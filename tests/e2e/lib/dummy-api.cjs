// Dummy versions of every outside service the site calls, behind one HTTP proxy that the test
// environment's Grav uses (system.http.proxy_url). HTTPS requests arrive as CONNECT tunnels: the proxy
// answers them itself with a throwaway certificate (the test environment turns peer verification off),
// so nothing leaves this machine. Unknown hosts get a 502, and every request is logged for the checks.
//
//   Jinxxy, itch.io, Gumroad, Lemon Squeezy, Sellfy  store data for Store Sync
//   api.frankfurter.dev                              ECB exchange rates
//   download.db-ip.com                               DB-IP Lite country and city databases (generated)

const http = require('http');
const tls = require('tls');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const mmdb = require('./mmdb.cjs');

const KEYS = {
    jinxxy: 'jx-test-key',
    itch: 'itch-test-key',
    gumroad: 'gum-test-token',
    lemonsqueezy: 'ls-test-key',
};
const SELLFY_STORE = 'https://dummy.sellfy.store';
const RATES = { date: '2026-12-01', rates: { USD: 1.1, GBP: 0.85, JPY: 165, SEK: 11.5, AUD: 1.66, CAD: 1.52 } };

// Visitor addresses used by the tests and what the databases say about them.
const VISITORS = {
    US: { ip: '216.160.83.56', record: { country: { iso_code: 'US' }, subdivisions: [{ names: { en: 'Washington' } }] } },
    TX: { ip: '216.160.84.10', record: { country: { iso_code: 'US' }, subdivisions: [{ names: { en: 'Texas' } }] } },
    DE: { ip: '5.10.20.30', record: { country: { iso_code: 'DE' }, subdivisions: [{ names: { en: 'Berlin' } }] } },
    GB: { ip: '81.2.69.142', record: { country: { iso_code: 'GB' }, subdivisions: [{ names: { en: 'England' } }] } },
    JP: { ip: '202.32.1.1', record: { country: { iso_code: 'JP' }, subdivisions: [{ names: { en: 'Tokyo' } }] } },
    NONE: { ip: '10.9.8.7', record: null }, // not in the databases
};

// The dummy stores' catalogues. IDs here are what the product pages' Storefront Links refer to.
const CATALOGUE = {
    jinxxy: [
        { id: 'jx-nebula', base_price: 30, currency_code: 'USD', created_at: '2026-01-10T00:00:00Z', sales: 3 },
        { id: 'jx-comet', base_price: 12.5, currency_code: 'USD', created_at: '2026-05-02T00:00:00Z', sales: 1 },
    ],
    itch: [
        { id: 4401, min_price: 2500, purchases_count: 40, published_at: '2025-11-20 10:00:00' },
        { id: 4402, min_price: 0, purchases_count: 900, published_at: '2026-08-01 10:00:00' },
    ],
    gumroad: [
        { id: 'gum-aurora==', price: 2000, currency: 'usd', sales_count: 7, custom_permalink: 'aurora', short_url: 'https://gum.co/l/aur' },
        { id: 'gum-deleted==', price: 100, currency: 'usd', deleted: true, short_url: 'https://gum.co/l/gone' },
    ],
    lemonsqueezy: [
        { id: '501', price: 4000, slug: 'eclipse-kit', created_at: '2026-02-14T00:00:00Z', test_mode: false },
        { id: '502', price: 999, slug: 'test-only', created_at: '2026-02-15T00:00:00Z', test_mode: true },
    ],
    sellfy: [
        { id: 'SFY1', slug: 'starfield', price: 18, currency: 'EUR' },
    ],
};

function json(res, status, body, type = 'application/json') {
    res.writeHead(status, { 'Content-Type': type });
    res.end(JSON.stringify(body));
}

function route(req, res, log) {
    const host = (req.headers.host || '').split(':')[0];
    const url = new URL(req.url, `https://${host}`);
    const p = url.pathname;
    log.push({ host, path: p, query: url.search });
    const bearer = (req.headers.authorization || '').replace(/^Bearer /, '');

    if (host === 'api.creators.jinxxy.com') {
        if (req.headers['x-api-key'] !== KEYS.jinxxy) return json(res, 401, { message: 'bad key' });
        const items = CATALOGUE.jinxxy;
        if (p === '/v1/products') return json(res, 200, { results: items.map(({ id }) => ({ id })), page_count: 1 });
        const product = p.match(/^\/v1\/products\/(.+)$/);
        if (product) {
            const item = items.find((i) => i.id === decodeURIComponent(product[1]));
            return item ? json(res, 200, item) : json(res, 404, { message: 'no product' });
        }
        // One paid order per sale, newest first, plus an unpaid one that must not count.
        const orders = items.flatMap((i) => Array.from({ length: i.sales }, (_, n) => ({ id: `o-${i.id}-${n}`, paid_at: '2026-06-01', target: i.id })));
        if (p === '/v1/orders') return json(res, 200, { results: [{ id: 'o-unpaid', paid_at: null }, ...orders.map(({ id, paid_at }) => ({ id, paid_at }))], page_count: 1 });
        const order = p.match(/^\/v1\/orders\/(.+)$/);
        if (order) {
            const o = orders.find((x) => x.id === decodeURIComponent(order[1]));
            return json(res, 200, { order_items: [{ target_id: o?.target, target_type: 'DIGITAL_PRODUCT' }, { target_id: 'fee', target_type: 'FEE' }] });
        }
    }
    if (host === 'api.itch.io' && p === '/profile/games') {
        if (bearer !== KEYS.itch) return json(res, 200, { errors: ['invalid key'] });
        return json(res, 200, { games: CATALOGUE.itch });
    }
    if (host === 'api.gumroad.com') {
        if (url.searchParams.get('access_token') !== KEYS.gumroad && bearer !== KEYS.gumroad) return json(res, 401, { success: false, message: 'bad token' });
        if (p === '/v2/products') return json(res, 200, { success: true, products: CATALOGUE.gumroad });
        if (p === '/v2/sales') return json(res, 200, { success: true, sales: [] });
    }
    if (host === 'api.lemonsqueezy.com') {
        if (bearer !== KEYS.lemonsqueezy) return json(res, 401, { errors: [{ detail: 'Unauthenticated.' }] });
        const page = (data) => json(res, 200, { data, meta: { page: { lastPage: 1 } } }, 'application/vnd.api+json');
        if (p === '/v1/stores') return page([{ id: '1', attributes: { currency: 'EUR' } }]);
        if (p === '/v1/products') return page(CATALOGUE.lemonsqueezy.map(({ id, ...a }) => ({ id, attributes: { store_id: 1, ...a } })));
        if (p === '/v1/orders') {
            return page([
                { id: '9003', attributes: { status: 'pending', first_order_item: { product_id: 501 } } },
                { id: '9002', attributes: { status: 'paid', first_order_item: { product_id: 501 } } },
                { id: '9001', attributes: { status: 'refunded', first_order_item: { product_id: 501 } } },
            ]);
        }
    }
    if (host === 'dummy.sellfy.store') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        if (p === '/' || p === '') {
            return res.end(CATALOGUE.sellfy.map((s) => `<div data-product-id="${s.id}"><a href="${SELLFY_STORE}/p/${s.slug}/">${s.slug}</a></div>`).join(''));
        }
        const item = CATALOGUE.sellfy.find((s) => p.replace(/\/$/, '') === `/p/${s.slug}`);
        if (item) {
            const ld = { '@context': 'https://schema.org', '@type': 'Product', name: item.slug, offers: { '@type': 'Offer', price: String(item.price), priceCurrency: item.currency } };
            return res.end(`<html><head><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body></body></html>`);
        }
        return res.end('');
    }
    if (host === 'api.frankfurter.dev' && p === '/v1/latest') return json(res, 200, { base: 'EUR', ...RATES });
    if (host === 'download.db-ip.com') {
        const m = p.match(/^\/free\/dbip-(country|city)-lite-(\d{4}-\d{2})\.mmdb\.gz$/);
        if (m) {
            const type = m[1] === 'city' ? 'DBIP-City-Lite' : 'DBIP-Country-Lite';
            const networks = Object.values(VISITORS).filter((v) => v.record).map((v) => ({
                cidr: v.ip.replace(/\.\d+$/, '.0') + '/24',
                record: m[1] === 'city' ? v.record : { country: v.record.country },
            }));
            res.writeHead(200, { 'Content-Type': 'application/gzip' });
            return res.end(zlib.gzipSync(mmdb.build(type, networks)));
        }
    }
    json(res, 404, { message: `dummy API has no ${host}${p}` });
}

/**
 * Starts the proxy on host:port (port 0 picks a free one).
 * @returns {Promise<{port: number, log: object[], close: () => Promise<void>}>}
 */
async function start(host, port, workDir) {
    fs.mkdirSync(workDir, { recursive: true });
    const key = path.join(workDir, 'proxy-key.pem');
    const cert = path.join(workDir, 'proxy-cert.pem');
    if (!fs.existsSync(cert)) {
        execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert,
            '-days', '2', '-subj', '/CN=wingspread-test-proxy'], { stdio: 'ignore' });
    }
    const log = [];
    const inner = http.createServer((req, res) => route(req, res, log));
    const options = { key: fs.readFileSync(key), cert: fs.readFileSync(cert), isServer: true };
    const proxy = http.createServer((req, res) => route(req, res, log)); // plain http:// through the proxy
    proxy.on('connect', (req, socket) => {
        socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        const secure = new tls.TLSSocket(socket, options);
        secure.on('error', () => socket.destroy());
        inner.emit('connection', secure);
    });
    await new Promise((resolve) => proxy.listen(port, host, resolve));
    return {
        port: proxy.address().port,
        log,
        close: () => new Promise((resolve) => { proxy.closeAllConnections?.(); proxy.close(() => resolve()); }),
    };
}

module.exports = { start, KEYS, SELLFY_STORE, RATES, VISITORS, CATALOGUE };

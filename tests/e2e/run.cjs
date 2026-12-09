// End-to-end tests for the Wingspread theme, on a dummy site with dummy outside services.
//
//   node tests/e2e/run.cjs              everything
//   node tests/e2e/run.cjs layout store  only the groups named (see GROUPS below)
//
// Needs the local Docker site with this theme, After Dark and Store Sync. Settings by environment:
//   WS_PORT        port the site listens on (default 8080)
//   WS_USER/WS_PASS Admin2 login (default admin / admin)
//   WS_USER_DIR    the site's user/ folder on this machine (default ~/Documents/WingspreadDocker)
//   WS_CONTAINER   Docker container of the site (default wingspread)
//   WS_PROXY_HOST  address of this machine as the container sees it (default: the container's gateway)
//   PLAYWRIGHT     path to the playwright package (default: require('playwright'))
//   WS_KEEP=1      keep the dummy site after the run, to look at it (http://wstest.local:<port>)
//
// How it stays away from the real site: everything happens in a Grav environment of its own,
// user/env/wstest.local/, with its own pages, media, data, logs and config. Grav only uses it for requests
// whose Host is wstest.local, which only the test browser sends. Store Sync and After Dark reach the
// "internet" through a dummy proxy (lib/dummy-api.cjs). The environment is removed at the end, and at
// the start of the next run if a run was interrupted.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const { Site, HOST } = require('./lib/site.cjs');
const dummy = require('./lib/dummy-api.cjs');
const probes = require('./lib/probes.cjs');

const PORT = process.env.WS_PORT || '8080';
const BASE = `http://${HOST}:${PORT}`;
const USER = process.env.WS_USER || 'admin';
const PASS = process.env.WS_PASS || 'admin';
const USER_DIR = process.env.WS_USER_DIR || path.join(os.homedir(), 'Documents/WingspreadDocker');
const CONTAINER = process.env.WS_CONTAINER ?? 'wingspread';
const THEME_DIR = path.resolve(__dirname, '../..');
const OUT = path.join(__dirname, 'output');
const FIX = path.join(__dirname, 'fixtures');

// Phones, tablets, laptops, desktops. The header's in-between widths are swept by the resize step.
const WIDTHS = [320, 375, 600, 768, 1024, 1180, 1280, 1440, 1920, 2560];
const STEP_LIMIT = 90_000;     // no single step may take longer than this
const RUN_LIMIT = 15 * 60_000; // nor the whole run
// Every template; the other header profiles use a few of them.
const PAGES = ['/', '/about', '/gallery', '/gallery/landscapes', '/gallery/events', '/products', '/products/nebula-cloak',
    '/docs', '/docs/getting-started', '/docs/getting-started/configuration/advanced', '/terms', '/no-such-page'];
// Media the theme crops on purpose (the user's choice): product card and carousel thumbnails.
const CROP_ALLOWED = [/\bcard__thumb > img$/, /\bws-product__thumb > (img|video)$/];

let passed = 0;
const expected404 = new Set();
const failures = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (cond, msg) => { if (!cond) throw new Error(typeof msg === 'function' ? msg() : msg); };
const sorted = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const eq = (a, b, what) => check(JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)), () => `${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

/**
 * Switches the dummy site's settings and invalidates Grav's cache, so no page is served as rendered
 * under the previous settings.
 */
async function useTheme(profile, extra) {
    site.theme(profile, extra);
    await sleep(1100); // config is reloaded when its file time changes
    await site.grav(`cache --env=${HOST}`);
    // Wait until every layout page is served with the new site title, so none comes from before the switch.
    const title = profile === 'plain' ? 'Site' : 'SPACEDRAGON STYLE';
    const get = (route) => new Promise((resolve) => {
        require('node:http').get({ host: '127.0.0.1', port: PORT, path: route, headers: { Host: `${HOST}:${PORT}` } }, (res) => {
            let body = '';
            res.on('data', (c) => { body += c; });
            res.on('end', () => resolve(body));
        }).on('error', () => resolve(''));
    });
    await until(async () => {
        for (const route of PAGES) if (!(await get(route)).includes(`ws-logo__title">${title}<`)) return false;
        return true;
    }, `the site still shows the settings from before switching to "${profile}"`, 15000);
}

/**
 * Clicks the middle of an element with the mouse, as a person would. Playwright's own click stalls on
 * "scrolling into view" for controls in the sticky header, though they are visible and stable.
 */
async function press(page, selector) {
    const el = page.locator(selector).locator('visible=true').first();
    await el.waitFor();
    const b = await el.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

async function until(fn, msg, timeout = 8000) {
    const end = Date.now() + timeout;
    let v;
    while (Date.now() < end) {
        v = await fn();
        if (v) return v;
        await sleep(100);
    }
    check(v, msg);
    return v;
}

async function step(name, fn, limit = STEP_LIMIT) {
    const started = Date.now();
    let timer;
    const secs = () => `${((Date.now() - started) / 1000).toFixed(1)}s`;
    try {
        await Promise.race([fn(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`step took over ${limit / 1000}s`)), limit); })]);
        passed++;
        console.log(`  ok   ${name} (${secs()})`);
    } catch (e) {
        failures.push(name);
        console.log(`  FAIL ${name} (${secs()})\n       ${String(e.message).split('\n').slice(0, process.env.WS_VERBOSE ? 40 : 6).join('\n       ')}`);
    } finally {
        clearTimeout(timer);
    }
}

// ----------------------------------------------------------------------
// Browser
// ----------------------------------------------------------------------

let browser;
const pageProblems = [];

/** A browser context for one visitor (country from dummy-api VISITORS). */
async function visitor(country = 'US', options = {}) {
    const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        extraHTTPHeaders: { 'X-Forwarded-For': dummy.VISITORS[country].ip },
        ...options,
    });
    ctx.setDefaultTimeout(5000);
    ctx.setDefaultNavigationTimeout(20000);
    ctx.on('page', watch);
    return ctx;
}

/** Records script errors, console errors and failed requests of the site (not of outside links). */
function watch(page) {
    page.on('pageerror', (e) => pageProblems.push(`${page.url()}: script error: ${e.message}`));
    page.on('console', (m) => {
        if (m.type() === 'error' && !/the server responded with a status of 404/.test(m.text())) {
            pageProblems.push(`${page.url()}: console: ${m.text()}`);
        }
    });
    page.on('response', (r) => {
        const u = new URL(r.url());
        if (u.host === `${HOST}:${PORT}` && r.status() >= 400 && !u.pathname.startsWith('/no-such-page') && !expected404.has(u.pathname)) {
            pageProblems.push(`${page.url()}: HTTP ${r.status()} for ${u.pathname}`);
        }
    });
}

/** Opens a page and waits until it has settled: loaded, fonts in, the header fitted. */
async function open(page, route) {
    await page.goto(BASE + route, { waitUntil: 'load' });
    await settle(page);
}

async function settle(page) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.querySelector('.ws-header')?.classList.contains('ws-nav-fitted'), null, { timeout: 5000 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await sleep(60);
}

const headerOf = (page) => page.evaluate(probes.header);
const overflowOf = (page) => page.evaluate(probes.overflow);
const croppedOf = (page) => page.evaluate(probes.cropped);

/** What has to be the same between two loads at one width: where every box is and how it's sized. */
const signature = (h) => JSON.stringify({
    bar: h.bar, logo: h.logo, title: h.title, nav: h.nav, links: h.links,
    navFit: h.navFit, logoFit: h.logoFit, collapsed: h.collapsed,
});

/**
 * The navigation bar's rules, whatever the content:
 * - exactly as wide as the page, never wider than its bar;
 * - a 10% gap on each side, then logo, title and navigation in order without overlapping;
 * - title and navigation shrink first (to half), then the logo (to 80%), then the links collapse into
 *   the menu button with everything back at full size;
 * - shrunk no more than needed, and not collapsed while the 50% / 80% limits would still fit.
 */
function checkHeader(h, where) {
    const at = `${where} at ${h.viewport}px`;
    check(h.fitted, `${at}: the header was never fitted`);
    eq(h.header.l, 0, `${at}: header left edge`);
    eq(h.header.w, h.page, `${at}: header width vs page width`);
    check(h.barOverflow <= 0, `${at}: the bar's content overflows it by ${h.barOverflow}px`);
    const gap = h.header.w * 0.1;
    check(Math.abs(h.padL - gap) <= 1 && Math.abs(h.padR - gap) <= 1, `${at}: side gaps ${h.padL}/${h.padR}px, expected 10% (${gap.toFixed(1)}px)`);
    const left = h.bar.l + h.padL;
    const right = h.bar.r - h.padR;
    check(h.logo.l >= left - 1, `${at}: logo starts at ${h.logo.l}, inside the gap (${left})`);
    check(h.nav.r <= right + 1, `${at}: navigation ends at ${h.nav.r}, inside the gap (${right})`);
    check(h.logo.r <= h.title.l + 1, `${at}: logo (to ${h.logo.r}) overlaps the title (from ${h.title.l})`);
    check(h.title.r <= h.nav.l + 1, `${at}: title (to ${h.title.r}) overlaps the navigation (from ${h.nav.l})`);
    if (h.collapsed) {
        eq(h.logoFit, 1, `${at}: logo size while collapsed`);
        check(h.burger && !h.linksShown, `${at}: collapsed, but menu button ${h.burger} / links ${h.linksShown}`);
        if (h.toggleIn !== null) eq(h.toggleIn, 'ws-mobile-nav__afterdark', `${at}: After Dark switch place while collapsed`);
    } else {
        check(h.navFit >= 0.5 && h.navFit <= 1, `${at}: title/navigation scale ${h.navFit} outside 0.5–1`);
        check(h.logoFit >= 0.8 && h.logoFit <= 1, `${at}: logo scale ${h.logoFit} outside 0.8–1`);
        check(h.logoFit === 1 || h.navFit === 0.5, `${at}: logo shrank to ${h.logoFit} before title/navigation reached half size (${h.navFit})`);
        check(!h.burger && h.linksShown, `${at}: links not shown (menu button ${h.burger})`);
        check(h.titleLines <= 1, `${at}: the title wraps onto ${h.titleLines} lines beside the links`);
        if (h.toggleIn !== null) eq(h.toggleIn, 'ws-afterdark', `${at}: After Dark switch place`);
        // Shrunk only as far as needed: once anything is scaled down, the row fills the space.
        if (h.navFit < 1 || h.logoFit < 1) {
            const used = h.nav.r - h.logo.l;
            check(right - left - used <= 3, `${at}: scaled down (${h.navFit}/${h.logoFit}) but ${Math.round(right - left - used)}px are left unused`);
        }
    }
}

/** Natural (full-size) widths, worked out from a bar that is not collapsed. */
const naturalSizes = (h) => ({
    logo: h.logo.w / h.logoFit,
    rest: (h.title.w + (h.nav.w - 20)) / h.navFit,
});

// ----------------------------------------------------------------------
// Fixtures made in the browser: photos of different shapes, a logo with empty margins, icons
// ----------------------------------------------------------------------

async function makeImages() {
    const page = await browser.newPage();
    const draw = (spec) => page.evaluate(async ({ w, h, type, kind, label }) => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        if (kind === 'logo') {
            // A pink triangle with a wide transparent margin, like a logo exported with padding.
            const m = w * 0.18;
            g.fillStyle = '#e65a72';
            g.beginPath(); g.moveTo(w / 2, m); g.lineTo(w - m, h - m); g.lineTo(m, h - m); g.closePath(); g.fill();
        } else {
            const grad = g.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, '#2c1966'); grad.addColorStop(0.5, '#ff3d5a'); grad.addColorStop(1, '#ffb347');
            g.fillStyle = grad; g.fillRect(0, 0, w, h);
            g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, w / 100); g.strokeRect(1, 1, w - 2, h - 2);
            g.fillStyle = '#fff'; g.font = `${Math.round(Math.min(w, h) / 6)}px sans-serif`; g.textAlign = 'center';
            g.fillText(label, w / 2, h / 2);
        }
        const url = c.toDataURL(type, 0.85);
        return url.slice(url.indexOf(',') + 1);
    }, spec);
    const specs = {
        'photo-wide.jpg': { w: 1600, h: 600, type: 'image/jpeg', label: 'WIDE' },
        'photo-tall.jpg': { w: 600, h: 1200, type: 'image/jpeg', label: 'TALL' },
        'photo-square.jpg': { w: 900, h: 900, type: 'image/jpeg', label: 'SQUARE' },
        'background.jpg': { w: 1920, h: 1080, type: 'image/jpeg', label: 'BACKGROUND' },
        'card-default.jpg': { w: 800, h: 600, type: 'image/jpeg', label: 'DEFAULT CARD' },
        'logo.png': { w: 480, h: 440, type: 'image/png', kind: 'logo' },
        'favicon.png': { w: 64, h: 64, type: 'image/png', label: 'F' },
        'icon-store.png': { w: 64, h: 64, type: 'image/png', label: 'S' },
        'icon-wide.png': { w: 300, h: 60, type: 'image/png', label: 'WIDE ICON' },
        'icon-tall.png': { w: 60, h: 240, type: 'image/png', label: 'T' },
    };
    const images = {};
    for (const [name, spec] of Object.entries(specs)) images[name] = Buffer.from(await draw(spec), 'base64');
    await page.close();
    return images;
}

// ----------------------------------------------------------------------
// Groups of checks
// ----------------------------------------------------------------------

let site;
let api;

const GROUPS = {
    async store() {
        console.log('\nStore Sync against the dummy store APIs');
        const data = () => JSON.parse(fs.readFileSync(path.join(site.dir, 'data/storesync/stores.json'), 'utf8'));
        await step('every store and the exchange rates sync', async () => {
            const d = data();
            const results = d.results.join('\n');
            for (const line of ['jinxxy: 2 products, 4 new paid orders counted', 'itch: 2 games', 'gumroad: 1 products',
                'lemonsqueezy: 1 products, 1 new paid orders counted', 'sellfy: 1 products', 'rates: 7 currencies, ECB rates of 2026-12-01']) {
                check(results.includes(line), `missing "${line}" in:\n${results}`);
            }
        });
        await step('unpaid, deleted, test-mode, pending and refunded items are left out', async () => {
            const d = data();
            eq(d.jinxxy.sales, { 'jx-nebula': 3, 'jx-comet': 1 }, 'Jinxxy sales');
            check(!d.gumroad.products['gum-deleted=='], 'a deleted Gumroad product was kept');
            check(!d.lemonsqueezy.products['502'], 'a test-mode Lemon Squeezy product was kept');
            eq(d.lemonsqueezy.sales, { 501: 1 }, 'Lemon Squeezy sales');
            check(!d.lemonsqueezy.orders['9003'], 'a pending order was marked counted');
            eq(d.sellfy.aliases, { SFY1: 'starfield' }, 'Sellfy aliases');
        });
        await step('a second scheduled run in the same hour calls no store', async () => {
            const before = api.log.length;
            const out = await site.grav(`scheduler --env=${HOST} -r storesync`);
            check(/Skipped|successfully/.test(out), out);
            eq(api.log.length - before, 0, 'requests made by the second run');
        });
        await step('both DB-IP databases were downloaded from the dummy server', async () => {
            check(fs.existsSync(path.join(site.dir, 'data/storesync/dbip-country-lite.mmdb')), 'no Store Sync database');
            check(fs.existsSync(path.join(site.dir, 'data/afterdark/dbip-city-lite.mmdb')), 'no After Dark database');
        });
        await step('no request went anywhere but the dummy services', async () => {
            const hosts = [...new Set(api.log.map((l) => l.host))].sort();
            eq(hosts, ['api.creators.jinxxy.com', 'api.frankfurter.dev', 'api.gumroad.com', 'api.itch.io', 'api.lemonsqueezy.com', 'download.db-ip.com', 'dummy.sellfy.store'], 'hosts called');
        });

        const prices = async (country) => {
            const ctx = await visitor(country);
            const page = await ctx.newPage();
            await open(page, '/products');
            const out = await page.evaluate(() => ({
                cards: Object.fromEntries([...document.querySelectorAll('.ws-products > [data-title]')].map((c) => [c.dataset.title.split(' ')[0], c.querySelector('.card__price')?.textContent.trim() ?? null])),
                note: document.querySelector('.ws-products__currency')?.textContent.trim() ?? null,
                credit: !!document.querySelector('.ws-footer__credit'),
            }));
            await ctx.close();
            return out;
        };
        await step('prices follow each price mode, in a US visitor\'s dollars', async () => {
            const p = await prices('US');
            eq(p.cards, { Nebula: '$30.00', Comet: '$25.00', Eclipse: '$44.00', Free: '$0.00', Starfield: '$19.80', Hand: '$9.99', An: null }, 'US prices');
            check(p.note && p.note.includes('USD') && p.credit, `currency note "${p.note}" / DB-IP credit ${p.credit}`);
        });
        await step('a visitor in Germany sees euros', async () => {
            const p = await prices('DE');
            eq([p.cards.Nebula, p.cards.Comet, p.cards.Eclipse, p.cards.Starfield, p.cards.Hand], ['€27.27', '€22.73', '€40.00', '€18.00', '€9.08'], 'DE prices');
        });
        await step('a visitor in Japan sees whole yen', async () => {
            const p = await prices('JP');
            eq([p.cards.Nebula, p.cards.Comet, p.cards.Eclipse, p.cards.Starfield], ['¥4,500', '¥3,750', '¥6,600', '¥2,970'], 'JP prices');
        });
        await step('an address with no location shows store prices, with no DB-IP credit', async () => {
            const p = await prices('NONE');
            eq([p.cards.Nebula, p.cards.Eclipse, p.cards.Starfield], ['$30.00', '€40.00', '€18.00'], 'unconverted prices');
            check(!p.note && !p.credit, 'currency note or credit shown without a location');
        });
    },

    async products() {
        console.log('\nProducts page');
        const ctx = await visitor('US');
        const page = await ctx.newPage();
        await open(page, '/products');
        const order = () => page.evaluate(() => [...document.querySelectorAll('.ws-products > [data-title]')]
            .filter((c) => getComputedStyle(c).display !== 'none' && !c.hidden).map((c) => c.dataset.title.split(' ')[0]));
        const reset = () => page.evaluate(() => {
            document.querySelectorAll('.ws-toggle[aria-pressed="true"]').forEach((b) => b.click());
            for (const s of ['.ws-store__search', '.ws-store__min', '.ws-store__max']) {
                const el = document.querySelector(s); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });
        const sortBy = async (value) => { await page.selectOption('.ws-store__sort', value); await sleep(300); };

        await step('After Dark products and categories are hidden while it is off', async () => {
            const titles = await order();
            check(!titles.includes('Midnight') && !titles.includes('Velvet'), `shown: ${titles}`);
            const toggles = await page.$$eval('.ws-toggle[data-filter="category"]', (b) => b.map((x) => x.dataset.value));
            check(!toggles.includes('Nocturne') && !toggles.includes('Lighting'), `category toggles: ${toggles}`);
        });
        await step('sorting: recent, price both ways (unpriced last), popular', async () => {
            await sortBy('recent');
            eq(await order(), ['Free', 'An', 'Hand', 'Starfield', 'Eclipse', 'Nebula', 'Comet'], 'recent');
            await sortBy('price-desc');
            eq(await order(), ['Eclipse', 'Nebula', 'Comet', 'Starfield', 'Hand', 'Free', 'An'], 'price high to low');
            await sortBy('price-asc');
            eq(await order(), ['Free', 'Hand', 'Starfield', 'Comet', 'Nebula', 'Eclipse', 'An'], 'price low to high');
            await sortBy('popular');
            eq((await order()).slice(0, 4), ['Free', 'Comet', 'Nebula', 'Eclipse'], 'popular');
            await sortBy('recent');
        });
        await step('filters: category, store, search, minimum price, free', async () => {
            await page.click('.ws-toggle[data-filter="category"][data-value="Accessories"]'); await sleep(250);
            eq((await order()).sort(), ['Comet', 'Free'], 'category Accessories');
            await reset();
            await page.click('.ws-toggle[data-filter="store"][data-value="Etsy"]'); await sleep(250);
            eq(await order(), ['Hand'], 'store Etsy');
            await reset();
            await page.fill('.ws-store__search', 'lemon'); await sleep(250);
            eq((await order()).sort(), ['Comet', 'Eclipse'], 'search "lemon"');
            await reset();
            await page.fill('.ws-store__min', '20'); await sleep(250);
            eq((await order()).sort(), ['Comet', 'Eclipse', 'Nebula'], 'minimum 20');
            await reset();
            await page.click('.ws-toggle[data-filter="free"]'); await sleep(250);
            eq(await order(), ['Free'], 'free');
            await reset(); await sleep(250);
        });
        await step('cards: picked image, else first page image, else the Default Card Image; store icons', async () => {
            const cards = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ws-products > [data-title]')].map((c) => [
                c.dataset.title.split(' ')[0],
                { img: c.querySelector('.card__thumb img').src.split('/').pop(), icons: c.querySelectorAll('.card__store-icon').length, links: c.querySelectorAll('.card__store').length },
            ])));
            check(/front/.test(cards.Nebula.img), `Nebula card ${cards.Nebula.img}`);
            check(/card/.test(cards.Comet.img) && !/default/.test(cards.Comet.img), `Comet card ${cards.Comet.img}`);
            check(/card-default/.test(cards.Hand.img), `Hand card ${cards.Hand.img}`);
            eq([cards.Nebula.icons, cards.Nebula.links], [2, 2], 'Nebula store icons/links');
            eq([cards.Comet.icons, cards.Comet.links], [1, 2], 'Comet: itch.io icon, Lemon Squeezy without one');
        });
        await step('card columns follow the settings at each breakpoint', async () => {
            for (const [w, cols] of [[500, 1], [700, 2], [1000, 2], [1300, 3], [1700, 4]]) {
                await page.setViewportSize({ width: w, height: 900 }); await sleep(250);
                const n = await page.evaluate(() => {
                    const items = [...document.querySelectorAll('.ws-products > [data-title]')].filter((c) => c.offsetParent);
                    const top = items[0].getBoundingClientRect().top;
                    return items.filter((c) => Math.abs(c.getBoundingClientRect().top - top) < 2).length;
                });
                eq(n, cols, `columns at ${w}px`);
            }
            await page.setViewportSize({ width: 1440, height: 900 });
        });
        await step('a card opens its product view, with the address following it, and closes', async () => {
            await page.click('.ws-products > [data-title^="Nebula"] .card__link');
            await until(() => page.evaluate(() => document.querySelector('#product-nebula-cloak')?.classList.contains('uk-open')), 'product view did not open');
            check((await page.evaluate(() => location.hash)) === '#product-nebula-cloak', 'address has no product hash');
            const o = await overflowOf(page);
            check(o.scroll <= 0 && !o.canScrollX, `page scrolls sideways with the product open: ${o.offenders}`);
            const slides = await page.$$eval('#product-nebula-cloak .uk-slideshow-items > *', (s) => s.length);
            eq(slides, 3, 'carousel items (two images and a video)');
            // The arrows only show on hover; the thumbnails always do.
            await page.click('#product-nebula-cloak .ws-product__thumbs > li:nth-child(3) a');
            await until(() => page.evaluate(() => document.querySelector('#product-nebula-cloak .ws-product__thumbs > li:nth-child(3)')?.classList.contains('uk-active')), 'the third thumbnail did not select its slide');
            await page.keyboard.press('Escape');
            await until(() => page.evaluate(() => !document.querySelector('#product-nebula-cloak.uk-open')), 'product view did not close');
        });
        await step('opening the page with a product\'s address opens that product', async () => {
            await page.goto(`${BASE}/products#product-comet-pin`, { waitUntil: 'load' });
            await until(() => page.evaluate(() => document.querySelector('#product-comet-pin')?.classList.contains('uk-open')), 'product from the address did not open');
            await page.keyboard.press('Escape');
        });
        await step('product backgrounds: own override, none, and the site background otherwise', async () => {
            const bg = await page.evaluate(() => ({
                kit: document.querySelector('#product-eclipse-kit').getAttribute('style') || '',
                free: document.querySelector('#product-free-sticker').getAttribute('style') || '',
                nebula: document.querySelector('#product-nebula-cloak').getAttribute('style') || '',
            }));
            check(/kit(-|\\2D )bg/.test(bg.kit), `Eclipse Kit style: ${bg.kit}`);
            check(/--ws-product-bg: none/.test(bg.free), `Free Sticker style: ${bg.free}`);
            check(!/--ws-product-bg/.test(bg.nebula), `Nebula Cloak style: ${bg.nebula}`);
        });
        await step('a product\'s own page shows its carousel and details', async () => {
            await open(page, '/products/nebula-cloak');
            const n = await page.$$eval('.ws-product .uk-slideshow-items > *', (s) => s.length);
            eq(n, 3, 'carousel items');
            check(await page.$('.ws-product__links a[href$="/docs"]'), 'no support link');
        });
        await ctx.close();
    },

    async gallery() {
        console.log('\nGallery');
        const ctx = await visitor('US');
        const page = await ctx.newPage();
        await open(page, '/gallery');
        const visible = () => page.evaluate(() => [...document.querySelectorAll('.ws-gallery__cell')].filter((c) => c.offsetParent).length);
        const rows = () => page.evaluate(() => [...document.querySelectorAll('.ws-gallery-subnav')].filter((r) => !r.hidden).map((r) => r.dataset.parent));
        const click = async (path) => { await page.click(`[data-path="${path}"] > a`); await sleep(400); };

        await step('category row: After Dark categories hidden while it is off', async () => {
            const cats = await page.$$eval('.ws-gallery-filter > .uk-subnav:not(.ws-gallery-subnav) [data-path]', (l) => l.map((x) => x.dataset.path));
            eq(cats, ['landscapes', 'events', 'clips'], 'categories');
        });
        await step('tab sub-categories: rows in picker order, deeper rows open with their parent', async () => {
            eq(await rows(), ['landscapes'], 'rows shown at first');
            const subs = await page.$$eval('[data-parent="landscapes"] [data-path]', (l) => l.map((x) => x.dataset.path));
            eq(subs, ['landscapes/2026', 'landscapes/2025'], 'Landscapes sub-categories (picker order)');
            eq(await visible(), 3 + 1 + 2 + 1, 'Landscapes items (own, 2025, 2026, Spring)');
            await click('landscapes/2026');
            eq(await rows(), ['landscapes', 'landscapes/2026'], 'rows with 2026 selected');
            eq(await visible(), 3, '2026 items (own and Spring)');
            await click('landscapes/2026/spring');
            eq(await visible(), 1, 'Spring items');
        });
        await step('section sub-categories: headings, picked media in picker order, After Dark section hidden', async () => {
            await click('events');
            const headings = await page.$$eval('.ws-gallery__section', (s) => s.filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
            eq(headings, ['Concerts'], 'section headings');
            const picked = await page.$$eval('.ws-gallery__cell[data-category~="events/concerts"] img', (i) => i.map((x) => x.src.split('/').pop().replace(/\..*$/, '')));
            check(picked[0]?.includes('picked-b') && picked[1]?.includes('picked-a'), `picked order: ${picked}`);
        });
        await step('videos show as video items', async () => {
            await click('clips');
            eq(await page.$$eval('.ws-gallery__cell', (c) => c.filter((x) => x.offsetParent && x.querySelector('video')).length), 1, 'video items');
        });
        await step('the lightbox opens a picture with its caption and closes', async () => {
            await click('landscapes');
            const target = await page.$('.ws-gallery__cell[data-category="landscapes"] a[href*="wide"]');
            await target.click();
            await until(() => page.evaluate(() => document.querySelector('.pswp--open img.pswp__img')), 'lightbox did not open');
            const caption = await until(() => page.evaluate(() => document.querySelector('.pswp__dynamic-caption')?.textContent.trim()), 'no caption');
            check(caption.includes('caption for the wide landscape'), `caption: ${caption}`);
            await sleep(600); // the opening animation ignores keys
            await page.keyboard.press('Escape');
            await until(() => page.evaluate(() => !document.querySelector('.pswp--open')), 'lightbox did not close');
        });
        await step('switching categories never moves the header or the page width', async () => {
            const ref = signature(await headerOf(page));
            for (const p of ['events', 'clips', 'landscapes', 'landscapes/2025', 'events']) {
                await click(p);
                eq(signature(await headerOf(page)), ref, `header after choosing ${p}`);
            }
        });
        await step('a category page shows that category only, its sub-category row selected', async () => {
            await open(page, '/gallery/landscapes');
            const rowsShown = await rows();
            eq(rowsShown, ['landscapes'], 'rows');
            check(!(await page.$('.ws-gallery-filter > .uk-subnav:not(.ws-gallery-subnav)')), 'a category row on a category page');
        });
        await ctx.close();
    },

    async afterdark() {
        console.log('\nAfter Dark');
        const switchOn = async (page) => {
            await press(page, '.ws-header .afterdark-toggle__half:last-of-type, .ws-mobile-nav__afterdark .afterdark-toggle__half:last-of-type');
            const dialog = await until(() => page.$('dialog.afterdark-confirm[open]'), 'no confirmation dialog');
            await dialog.$eval('button[value="yes"]', (b) => b.click());
            await page.waitForFunction(() => document.querySelector('#afterdark-show')?.checked);
            await settle(page);
            await sleep(400);
        };
        for (const width of [1920, 1366, 1024, 375]) {
            await step(`switching on at ${width}px: confirmation, gated content appears, header as on a fresh load`, async () => {
                const ctx = await visitor('US', { viewport: { width, height: 900 } });
                const page = await ctx.newPage();
                await open(page, '/gallery');
                const before = await page.evaluate(() => document.documentElement.clientWidth);
                const h = await headerOf(page);
                if (h.collapsed) { await page.click('.ws-burger'); await sleep(400); }
                await switchOn(page);
                const live = await headerOf(page);
                checkHeader(live, 'after switching After Dark on');
                eq(await page.evaluate(() => document.documentElement.clientWidth), before, 'page width after switching');
                const cats = await page.$$eval('.ws-gallery-filter > .uk-subnav:not(.ws-gallery-subnav) [data-path]', (l) => l.map((x) => x.dataset.path));
                check(cats.includes('after-dark'), `categories after switching: ${cats}`);
                const fresh = await ctx.newPage();
                await open(fresh, '/gallery');
                const reload = await headerOf(fresh);
                check(reload.links.includes('After Dark Lounge') || reload.collapsed, `fresh load links: ${reload.links}`);
                eq(signature(live), signature(reload), 'header after switching vs a fresh load');
                await ctx.close();
            });
        }
        await step('with After Dark on: products, categories and the Lounge page show; off hides them again', async () => {
            const ctx = await visitor('US');
            const page = await ctx.newPage();
            await open(page, '/products');
            await switchOn(page);
            const titles = await page.$$eval('.ws-products > [data-title]', (c) => c.map((x) => x.dataset.title.split(' ')[0]));
            check(titles.includes('Midnight') && titles.includes('Velvet'), `products: ${titles}`);
            await open(page, '/lounge');
            check((await page.title()).includes('Lounge'), 'Lounge page not shown');
            await open(page, '/gallery/events');
            const headings = await page.$$eval('.ws-gallery__section', (s) => s.map((x) => x.textContent.trim()));
            check(headings.includes('Late Shows'), `sections: ${headings}`);
            await press(page, '.ws-header .afterdark-toggle__half:first-of-type');
            await page.waitForFunction(() => document.querySelector('#afterdark-hide')?.checked);
            await settle(page);
            const after = await page.$$eval('.ws-gallery__section', (s) => s.filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
            check(!after.includes('Late Shows'), `sections after switching off: ${after}`);
            expected404.add('/lounge'); // asked for on purpose: hidden while After Dark is off
            const res = await page.goto(`${BASE}/lounge`);
            check(res.status() === 404, `Lounge with After Dark off: HTTP ${res.status()}`);
            await ctx.close();
        });
        for (const [who, blocked] of [['GB', true], ['TX', true], ['US', false]]) {
            await step(`location blocking: a visitor from ${who} is ${blocked ? '' : 'not '}blocked`, async () => {
                const ctx = await visitor(who);
                const page = await ctx.newPage();
                await open(page, '/');
                await press(page, '.ws-header .afterdark-toggle__half:last-of-type');
                // The plugin asks the server first: a blocked visitor gets the blocked dialog, anyone else the confirmation.
                await until(() => page.$('dialog[open]'), 'no dialog');
                await page.evaluate(() => document.querySelector('dialog.afterdark-confirm[open] button[value="yes"]')?.click());
                await sleep(800);
                const state = await page.evaluate(() => ({
                    on: document.querySelector('#afterdark-show').checked,
                    dialog: document.querySelector('dialog[open]')?.matches('[data-afterdark-blocked]') ? 'blocked' : document.querySelector('dialog[open]')?.className || '',
                }));
                if (blocked) check(!state.on && state.dialog === 'blocked', `blocked visitor: ${JSON.stringify(state)}`);
                else check(state.on, `allowed visitor could not switch on: ${JSON.stringify(state)}`);
                await ctx.close();
            });
        }
    },

    async navigation() {
        console.log('\nIn-page navigation');
        const ctx = await visitor('US');
        const page = await ctx.newPage();
        await open(page, '/');
        await step('links swap the page in place; the header stays and matches a fresh load', async () => {
            await page.evaluate(() => { document.querySelector('.ws-header').dataset.kept = '1'; });
            for (const [label, route] of [['Products', '/products'], ['Gallery', '/gallery'], ['Documentation', '/docs'], ['About Me', '/about']]) {
                await page.click(`.ws-header .uk-navbar-nav a:has-text("${label}")`);
                await page.waitForURL(`**${route}`);
                await settle(page);
                await sleep(300);
                check(await page.evaluate(() => document.querySelector('.ws-header').dataset.kept === '1'), `${label}: the page was fully reloaded`);
                const live = await headerOf(page);
                const active = await page.$eval('.ws-header .uk-navbar-nav .uk-active', (li) => li.textContent.trim()).catch(() => null);
                eq(active, label, `${label}: active link`);
                const fresh = await ctx.newPage();
                await open(fresh, route);
                eq(signature(live), signature(await headerOf(fresh)), `${label}: header vs a fresh load`);
                await fresh.close();
            }
        });
        await step('back and forward work', async () => {
            await page.goBack(); await page.waitForURL('**/docs'); await settle(page);
            await page.goForward(); await page.waitForURL('**/about'); await settle(page);
            eq(await page.$eval('h1', (h) => h.textContent.trim()), 'About Me', 'heading after forward');
        });
        await step('docs: contents tree, breadcrumbs, previous and next', async () => {
            await open(page, '/docs/getting-started/configuration/advanced');
            const crumbs = await page.$$eval('.uk-breadcrumb li', (l) => l.map((x) => x.textContent.trim()));
            eq(crumbs, ['Documentation', 'Getting Started', 'Configuration', 'Advanced'], 'breadcrumbs');
            const pager = await page.$$eval('.uk-pagination a', (l) => l.map((x) => x.textContent.trim()));
            eq(pager, ['Configuration', 'Products'], 'previous / next');
            const tree = await page.$$eval('#ws-docs-nav .uk-nav > li > a', (l) => l.map((x) => x.textContent.trim()));
            eq(tree, ['1. Getting Started', '2. Products'], 'top of the tree');
            await page.setViewportSize({ width: 375, height: 800 });
            await sleep(300);
            check(!(await page.isVisible('#ws-docs-nav')), 'contents shown on a phone before asking');
            await page.click('[aria-controls="ws-docs-nav"]');
            await until(() => page.isVisible('#ws-docs-nav'), 'contents did not open');
        });
        await step('front page links: every icon in the same box, fitted, text links readable', async () => {
            await page.setViewportSize({ width: 1440, height: 900 });
            await open(page, '/');
            const links = await page.$$eval('.ws-socials__link', (l) => l.map((a) => {
                const box = a.querySelector('.ws-socials__box')?.getBoundingClientRect();
                const img = a.querySelector('img');
                const ib = img?.getBoundingClientRect();
                return { box: box ? [Math.round(box.width), Math.round(box.height)] : null, fit: img ? getComputedStyle(img).objectFit : null, inside: ib && box ? ib.width <= box.width + 1 && ib.height <= box.height + 1 : true, text: a.querySelector('.ws-socials__text')?.textContent.trim() ?? null };
            }));
            eq(links.length, 6, 'links');
            const boxes = new Set(links.filter((l) => l.box).map((l) => l.box.join('x')));
            eq(boxes.size, 1, `icon box sizes ${[...boxes]}`);
            check(links.every((l) => l.inside && (l.fit === null || l.fit === 'contain')), `icons not fitted: ${JSON.stringify(links)}`);
            check(links.some((l) => l.text && !l.box), 'the text-only link is missing');
        });
        await step('a 404 page uses the theme', async () => {
            const res = await page.goto(`${BASE}/no-such-page`);
            eq(res.status(), 404, 'status');
            check((await page.$eval('h1', (h) => h.textContent)).includes('404'), 'heading');
        });
        await ctx.close();
    },

    async settings() {
        console.log('\nTheme settings');
        const ctx = await visitor('US');
        const page = await ctx.newPage();
        await open(page, '/');
        await step('colours, fonts and the logo font reach the page', async () => {
            const s = await page.evaluate(() => {
                const root = getComputedStyle(document.documentElement);
                const title = document.querySelector('.ws-logo__text');
                return {
                    banner: root.getPropertyValue('--ws-banner-bottom').trim().toUpperCase(),
                    accent: root.getPropertyValue('--ws-accent').trim().toUpperCase(),
                    font: getComputedStyle(title).fontFamily,
                    loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
                };
            });
            eq([s.banner, s.accent], ['#2C1966', '#EAB308'], 'colour variables');
            check(s.loaded.some((f) => s.font.includes(f.replace(/"/g, ''))), `title font ${s.font} not among loaded fonts ${s.loaded}`);
        });
        await step('footer links: email, page routes and an outside link', async () => {
            const links = await page.$$eval('.ws-footer .uk-subnav a', (l) => l.map((a) => [a.textContent.trim(), a.getAttribute('href'), a.target]));
            eq(links.map((l) => l[0]), ['Contact Me', 'Terms & Conditions', 'Licence', 'Elsewhere'], 'labels');
            check(links[0][1].startsWith('mailto:'), `email link ${links[0][1]}`);
            check(links[1][1].endsWith('/terms') && links[1][2] === '', `terms link ${links[1]}`);
            check(links[3][2] === '_blank', 'outside link does not open a new tab');
        });
        await step('background image on pages, none on documentation', async () => {
            const bg = async (route) => { await open(page, route); return page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage); };
            check(/background\.jpg/.test(await bg('/')), 'no background on the front page');
            check(!/background\.jpg/.test(await bg('/docs')), 'background on documentation');
        });
        await step('logo underline setting', async () => {
            await open(page, '/');
            const deco = await page.$eval('.ws-logo__title', (t) => getComputedStyle(t).textDecorationLine);
            eq(deco, 'underline', 'underline with the setting on');
        });
        await step('mobile logo size applies on narrow screens', async () => {
            await page.setViewportSize({ width: 375, height: 800 });
            await settle(page);
            const h = await headerOf(page);
            check(Math.abs(h.logoImg.h - 64 * 4 / 3) <= 1, `logo height ${h.logoImg.h}px, expected 64pt`);
            await page.setViewportSize({ width: 1440, height: 900 });
        });
        await step('nothing is cropped except product card and carousel thumbnails', async () => {
            const bad = [];
            for (const route of ['/', '/about', '/gallery', '/gallery/events', '/products', '/products/nebula-cloak', '/docs']) {
                await open(page, route);
                for (const c of await croppedOf(page)) if (!CROP_ALLOWED.some((re) => re.test(c.cls))) bad.push(`${route}: ${c.cls} (${c.fit}) ${c.src}`);
            }
            check(bad.length === 0, bad.join('\n'));
        });
        await ctx.close();

        // Logo Zoom Factor: the image grows, its space in the bar doesn't.
        await step('Logo Zoom Factor enlarges the image, not its space', async () => {
            await useTheme('zoomed');
            const c = await visitor('US');
            const p = await c.newPage();
            const zoomed = await until(async () => {
                await open(p, '/');
                const h = await headerOf(p);
                return /matrix\(1\.5, 0, 0, 1\.5/.test(h.logoImgTransform) ? h : null;
            }, 'the zoomed logo never showed (transform stayed at 1)', 10000);
            await useTheme('zoomed', { logo_zoom: 100 });
            await open(p, '/');
            const plain = await headerOf(p);
            check(/matrix\(1\.5, 0, 0, 1\.5/.test(zoomed.logoImgTransform), `transform ${zoomed.logoImgTransform}`);
            eq([zoomed.logo.w, zoomed.logo.h], [plain.logo.w, plain.logo.h], 'logo box with and without zoom');
            await c.close();
            await useTheme('big');
        });
    },

    async layout() {
        console.log('\nLayout: every page at every width, for each header profile');
        for (const profile of ['big', 'zoomed', 'favicon', 'plain']) {
            await useTheme(profile);
            const ctx = await visitor('US');
            const page = await ctx.newPage();
            const byWidth = {};
            const pages = profile === 'big' ? PAGES : ['/', '/products', '/gallery/events', '/docs'];
            await step(`[${profile}] header rules, no sideways scrolling, ${pages.length} pages × ${WIDTHS.length} widths`, async () => {
                const errors = [];
                for (const width of WIDTHS) {
                    await page.setViewportSize({ width, height: 900 });
                    for (const route of pages) {
                        await open(page, route);
                        const h = await headerOf(page);
                        try { checkHeader(h, `${route}`); } catch (e) { errors.push(e.message); }
                        const o = await overflowOf(page);
                        if (o.scroll > 0 || o.canScrollX) errors.push(`${route} at ${width}px scrolls sideways by ${o.scroll}px: ${o.offenders.join(', ')}`);
                        else if (o.offenders.length) errors.push(`${route} at ${width}px: past the right edge: ${o.offenders.join(', ')}`);
                        (byWidth[width] ??= []).push([route, signature(h), h]);
                    }
                }
                check(errors.length === 0, () => `${errors.length} problems:\n` + [...new Set(errors)].slice(0, 25).join('\n'));
            }, 400_000);
            await step(`[${profile}] the header is identical on every page at each width`, async () => {
                const errors = [];
                for (const [width, list] of Object.entries(byWidth)) {
                    const [ref, sig] = list[0];
                    for (const [route, s] of list) if (s !== sig) errors.push(`${width}px: ${route} differs from ${ref}\n   ${s}\n   ${sig}`);
                }
                check(errors.length === 0, errors.slice(0, 6).join('\n'));
            });
            await step(`[${profile}] narrowing the window shrinks in order and collapses only past the limits`, async () => {
                const rows = WIDTHS.map((w) => byWidth[w][0][2]).reverse(); // widest first
                let collapsedSeen = false;
                let prev = null;
                const open = rows.find((h) => !h.collapsed);
                const nat = open ? naturalSizes(open) : null;
                for (const h of rows) {
                    if (collapsedSeen) check(h.collapsed, `${h.viewport}px: links came back after collapsing at a wider width`);
                    collapsedSeen ||= h.collapsed;
                    if (prev && !h.collapsed && !prev.collapsed) {
                        check(h.navFit <= prev.navFit + 0.002, `${h.viewport}px: title/navigation grew (${prev.navFit}→${h.navFit}) as the window narrowed`);
                        check(h.logoFit <= prev.logoFit + 0.002, `${h.viewport}px: logo grew (${prev.logoFit}→${h.logoFit}) as the window narrowed`);
                    }
                    if (h.collapsed && nat) {
                        const available = h.bar.w - h.padL - h.padR;
                        const smallest = nat.logo * 0.8 + nat.rest * 0.5 + 20;
                        check(smallest > available - 2, `${h.viewport}px: collapsed although logo 80% + rest 50% (${Math.round(smallest)}px) fits ${Math.round(available)}px`);
                    }
                    prev = h;
                }
            });
            await step(`[${profile}] resizing back and forth matches a fresh load at each width`, async () => {
                const errors = [];
                await page.setViewportSize({ width: 2560, height: 900 });
                await open(page, '/products');
                for (const width of [...WIDTHS].reverse().concat(WIDTHS)) {
                    await page.setViewportSize({ width, height: 900 });
                    await sleep(150);
                    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
                    const h = await headerOf(page);
                    const ref = byWidth[width].find(([r]) => r === '/products')[1];
                    if (signature(h) !== ref) errors.push(`${width}px after resizing:\n   ${signature(h)}\n   ${ref}`);
                }
                check(errors.length === 0, errors.slice(0, 4).join('\n'));
            });
            await step(`[${profile}] the header stays put after loading (late fonts and images) and while scrolled`, async () => {
                for (const width of [375, 1024, 1440]) {
                    await page.setViewportSize({ width, height: 700 });
                    await open(page, '/about');
                    const first = signature(await headerOf(page));
                    await sleep(1200);
                    eq(signature(await headerOf(page)), first, `${width}px, 1.2 s after load`);
                    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
                    await sleep(400);
                    const h = await headerOf(page);
                    eq(h.header.w, h.page, `${width}px, header width while scrolled`);
                    await page.evaluate(() => window.scrollTo(0, 0));
                }
            });
            await step(`[${profile}] the open menu and the open lightbox don't scroll sideways`, async () => {
                for (const width of [320, 414]) {
                    await page.setViewportSize({ width, height: 800 });
                    await open(page, '/gallery');
                    const h = await headerOf(page);
                    if (h.collapsed) {
                        await page.click('.ws-burger');
                        await sleep(400);
                        const o = await overflowOf(page);
                        check(o.scroll <= 0 && !o.canScrollX, `${width}px with the menu open: ${o.offenders}`);
                        await page.click('.ws-burger');
                        await sleep(300);
                    }
                    await page.click('.ws-gallery__cell a');
                    await until(() => page.$('.pswp--open'), 'lightbox did not open');
                    await sleep(600);
                    const o = await overflowOf(page);
                    check(o.scroll <= 0 && !o.canScrollX, `${width}px with the lightbox open: ${o.offenders}`);
                    await page.keyboard.press('Escape');
                    await sleep(300);
                }
            });
            if (profile === 'favicon') {
                await step('[favicon] without a logo override the favicon shows, without the underline', async () => {
                    await page.setViewportSize({ width: 1440, height: 900 });
                    await open(page, '/');
                    check(await page.$(`.ws-logo__icon[src*="${'wingspread-e2e-favicon'}"]`), 'no favicon in the bar');
                    eq(await page.$eval('.ws-logo__title', (t) => getComputedStyle(t).textDecorationLine), 'none', 'underline');
                });
            }
            if (profile === 'plain') {
                await step('[plain] with In-Page Navigation off, links load whole pages', async () => {
                    await page.setViewportSize({ width: 1440, height: 900 });
                    await open(page, '/');
                    await page.evaluate(() => { document.querySelector('.ws-header').dataset.kept = '1'; });
                    await page.click('.ws-header .uk-navbar-nav a:has-text("Products")');
                    await page.waitForURL('**/products');
                    await settle(page);
                    check(await page.evaluate(() => !document.querySelector('.ws-header').dataset.kept), 'the page was swapped in place');
                });
            }
            await ctx.close();
        }
        await useTheme('big');
    },

    async admin() {
        console.log('\nAdmin2');
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
        ctx.setDefaultTimeout(15000);
        const page = await ctx.newPage();
        await step('the theme settings show Logo Zoom Factor at 100%', async () => {
            await page.goto(`${BASE}/admin/login`);
            await page.waitForSelector('input[type=password]');
            await page.fill('input[type=text], input[name=username]', USER);
            await page.fill('input[type=password]', PASS);
            await page.keyboard.press('Enter');
            await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 15000 });
            await page.goto(`${BASE}/admin/themes/wingspread`);
            // The label holds the help text too, so look for the text node itself, then the field's input.
            const value = await until(() => page.evaluate(() => {
                const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                let n;
                while ((n = walk.nextNode()) && n.data.trim() !== 'Logo Zoom Factor');
                if (!n) return null;
                let box = n.parentElement;
                for (let i = 0; i < 6 && box && !box.querySelector('input'); i++) box = box.parentElement;
                return box?.querySelector('input')?.value ?? null;
            }), 'no Logo Zoom Factor field', 15000);
            check(value === '100', `Logo Zoom Factor shows ${value}`);
        });
        await step('a gallery category has the Afterdark switch', async () => {
            await page.goto(`${BASE}/admin/pages/edit/gallery/landscapes`);
            await page.getByRole('button', { name: 'Gallery', exact: true }).first().click();
            await until(async () => (await page.getByText('Afterdark', { exact: true }).count()) > 0, 'no Afterdark field', 15000);
        });
        await ctx.close();
    },
};

// ----------------------------------------------------------------------

async function main() {
    const only = process.argv.slice(2);
    fs.mkdirSync(OUT, { recursive: true });
    site = new Site({ userDir: USER_DIR, container: CONTAINER, themeDir: THEME_DIR });
    let proxyHost = process.env.WS_PROXY_HOST;
    if (!proxyHost) {
        const net = execFileSync('docker', ['inspect', '-f', '{{range .NetworkSettings.Networks}}{{.Gateway}} {{end}}', CONTAINER], { encoding: 'utf8' }).trim().split(' ')[0];
        proxyHost = net;
    }
    api = await dummy.start(proxyHost, 0, OUT);
    browser = await chromium.launch({ args: [`--host-resolver-rules=MAP ${HOST} 127.0.0.1`] });
    const cleanup = async () => {
        try { await browser?.close(); } catch {}
        try { await api?.close(); } catch {}
        if (process.env.WS_KEEP) console.log(`Kept the dummy site at ${BASE} (WS_KEEP); the next run removes it.`);
        else site.teardown();
    };
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
        process.on(sig, async () => { console.log(`\n${sig}: cleaning up`); await cleanup(); process.exit(130); });
    }
    const watchdog = setTimeout(async () => {
        console.log(`\nThe run took over ${RUN_LIMIT / 60000} minutes: stopping and cleaning up`);
        await cleanup();
        process.exit(2);
    }, RUN_LIMIT);
    watchdog.unref();
    const runStarted = Date.now();

    try {
        console.log('Setting up the dummy site');
        const images = await makeImages();
        const videos = { 'clip.webm': fs.readFileSync(path.join(FIX, 'clip.webm')) };
        site.build({ proxyUrl: `http://${proxyHost}:${api.port}`, images, videos });
        await site.grav('clearcache');
        const sync = await site.grav(`scheduler --env=${HOST} -r storesync`);
        const geo = (await site.grav(`scheduler --env=${HOST} -r storesync-geoip`)) + (await site.grav(`scheduler --env=${HOST} -r afterdark-geoip`));
        if (!/successfully/.test(sync) || !/successfully/.test(geo)) console.log(`  (scheduler output)\n${sync}\n${geo}`);

        for (const [name, run] of Object.entries(GROUPS)) {
            if (only.length && !only.includes(name)) continue;
            await run();
        }

        console.log('\nSite health');
        await step('no script errors, console errors or failed requests on any page', async () => {
            const unique = [...new Set(pageProblems)];
            check(unique.length === 0, unique.slice(0, 15).join('\n'));
        });
        await step('no PHP errors or warnings in the dummy site\'s log', async () => {
            const log = path.join(site.dir, 'logs', 'grav.log');
            const lines = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter((l) => /\.(CRITICAL|ERROR|WARNING|ALERT|EMERGENCY):/.test(l)) : [];
            check(lines.length === 0, lines.slice(0, 8).map((l) => l.slice(0, 300)).join('\n'));
        });
    } finally {
        await cleanup();
    }

    console.log(`\n${passed} passed, ${failures.length} failed in ${((Date.now() - runStarted) / 60000).toFixed(1)} minutes`);
    if (failures.length) console.log('Failed:\n  ' + failures.join('\n  '));
    process.exit(failures.length ? 1 : 0);
}

main().catch(async (e) => {
    console.error(e);
    try { await browser?.close(); } catch {}
    try { await api?.close(); } catch {}
    try { site?.teardown(); } catch {}
    process.exit(1);
});

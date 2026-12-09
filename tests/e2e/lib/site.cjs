// The dummy site the suite runs against: a Grav environment of its own (user/env/<HOST>/) with its own
// pages, site media, data and logs, so the real site is never touched. Grav picks the environment from
// the Host header, so it is only used by requests to http://<HOST>:<port>; the browser maps that name
// to the server. Config files are written as JSON, which YAML reads as well.

const fs = require('fs');
const path = require('path');
const { execFile, execFileSync } = require('child_process');
const { KEYS, SELLFY_STORE } = require('./dummy-api.cjs');

const HOST = 'wstest.local';
const FAVICON = 'wingspread-e2e-favicon.png'; // user/media/admin-next/ is the only place Admin2 favicons live

const front = (header, body = '') => `---\n${JSON.stringify(header, null, 2)}\n---\n\n${body}\n`;

class Site {
    constructor({ userDir, container, themeDir }) {
        this.userDir = userDir;
        this.container = container;
        this.themeDir = themeDir;
        this.envRoot = path.join(userDir, 'env');
        this.dir = path.join(this.envRoot, HOST);
        this.pages = path.join(this.dir, 'pages');
        this.media = path.join(this.dir, 'media');
        this.config = path.join(this.dir, 'config');
        this.inContainer = `/var/www/html/user/env/${HOST}`;
        this.favicon = path.join(userDir, 'media', 'admin-next', FAVICON);
        this.stateFile = path.join(userDir, 'env', `.${HOST}-e2e.json`);
    }

    sh(cmd, user = 'root') {
        if (!this.container) return '';
        return execFileSync('docker', ['exec', '-u', user, this.container, 'sh', '-c', cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    }

    /** Runs bin/grav in the container. Asynchronous, so the dummy API server in this process keeps answering. */
    grav(args) {
        return new Promise((resolve) => {
            execFile('docker', ['exec', '-u', 'www-data', this.container, 'sh', '-c', `cd /var/www/html && bin/grav ${args} 2>&1`],
                { encoding: 'utf8', maxBuffer: 1 << 24 }, (err, stdout) => resolve(String(stdout || err?.message || '')));
        });
    }

    /** Removes everything a run (this one or an interrupted earlier one) left behind. */
    teardown() {
        let state = {};
        try { state = JSON.parse(fs.readFileSync(this.stateFile, 'utf8')); } catch {}
        // Files the server wrote belong to its user, so the server removes them.
        try { this.sh(`rm -rf ${this.inContainer}`); } catch {}
        fs.rmSync(this.dir, { recursive: true, force: true });
        if (state.favicon !== false) fs.rmSync(this.favicon, { force: true });
        if (state.createdEnvRoot) {
            try { this.sh(`rm -f /var/www/html/user/env/.${HOST}-e2e.json; rmdir /var/www/html/user/env`); } catch {}
            fs.rmSync(this.stateFile, { force: true });
            try { fs.rmdirSync(this.envRoot); } catch {}
        } else {
            fs.rmSync(this.stateFile, { force: true });
        }
    }

    write(rel, content) {
        const file = path.join(this.dir, rel);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);
        return file;
    }

    yaml(rel, data) {
        return this.write(path.join('config', rel), JSON.stringify(data, null, 2) + '\n');
    }

    page(route, template, header, body = '') {
        return this.write(path.join('pages', route, `${template}.md`), front(header, body));
    }

    /** Builds the environment. `images` maps file names to image bytes made by the runner. */
    build({ proxyUrl, images, videos }) {
        this.teardown();
        const createdEnvRoot = !fs.existsSync(this.envRoot);
        const hadFavicon = fs.existsSync(this.favicon);
        fs.mkdirSync(this.dir, { recursive: true });
        fs.writeFileSync(this.stateFile, JSON.stringify({ createdEnvRoot, favicon: hadFavicon ? false : true }));
        for (const d of ['data', 'logs', 'media', 'pages']) fs.mkdirSync(path.join(this.dir, d), { recursive: true });
        // The server writes data and logs here.
        this.sh(`chown -R www-data ${this.inContainer}/data ${this.inContainer}/logs`);

        this.yaml('streams.yaml', {
            schemes: {
                page: { type: 'ReadOnlyStream', prefixes: { '': [`user://env/${HOST}/pages`] } },
                'user-data': { type: 'Stream', prefixes: { '': [`user://env/${HOST}/data`] } },
                media: { type: 'Stream', prefixes: { '': [`user://env/${HOST}/media`] } },
                log: { type: 'Stream', prefixes: { '': [`user://env/${HOST}/logs`] } },
            },
        });
        this.yaml('system.yaml', {
            home: { alias: '/home' },
            pages: { theme: 'wingspread' },
            cache: { enabled: true, check: { method: 'file' } },
            errors: { display: 0, log: true },
            debugger: { enabled: false },
            http: { proxy_url: proxyUrl, verify_peer: false, verify_host: false, enable_proxy: true },
            // The tests choose the visitor's address with X-Forwarded-For.
            http_x_forwarded: { ip: true },
        });
        this.yaml('site.yaml', { title: 'SPACEDRAGON STYLE', author: { name: 'Test' } });
        this.yaml('admin-next.yaml', { ui: { branding: { favicon: FAVICON } } });
        if (!hadFavicon) {
            fs.mkdirSync(path.dirname(this.favicon), { recursive: true });
            fs.writeFileSync(this.favicon, images['favicon.png']);
        }

        this.yaml('plugins/storesync.yaml', {
            enabled: true,
            jinxxy_api_key: KEYS.jinxxy,
            itch_api_key: KEYS.itch,
            gumroad_access_token: KEYS.gumroad,
            lemonsqueezy_api_key: KEYS.lemonsqueezy,
            sellfy_store_url: SELLFY_STORE,
            convert_prices: true,
            price_mode: 'highest',
            price_source: 'jinxxy',
            signalcraft_api: false,
        });
        this.yaml('plugins/afterdark.yaml', {
            enabled: true,
            geo_enabled: true,
            geo_blocked: ['GB', 'US/Texas'],
        });

        // Site media: logo, background, card image, store icons, fonts.
        for (const [name, bytes] of Object.entries(images)) {
            if (name !== 'favicon.png') fs.writeFileSync(path.join(this.media, name), bytes);
        }
        fs.mkdirSync(path.join(this.media, 'fonts'), { recursive: true });
        fs.copyFileSync(path.join(this.themeDir, 'fonts', 'OpenSans-Regular.ttf'), path.join(this.media, 'fonts', 'OpenSans-Regular.ttf'));

        this.theme('big');
        this.buildPages(images, videos);
        return this;
    }

    /**
     * Theme settings, with every feature switched on. Header profiles change the logo and title:
     *   big      a large logo with a long title (the published site's shape)
     *   zoomed   a small logo enlarged by Logo Zoom Factor
     *   favicon  no logo override: the favicon beside the title
     *   plain    no logo, no favicon, short title, no in-page navigation
     */
    theme(profile, extra = {}) {
        const logo = { big: 'media://logo.png', zoomed: 'media://logo.png', favicon: '', plain: '' }[profile];
        const settings = {
            enabled: true,
            default_lang: 'en',
            footer_links: [
                { label: 'Contact Me', link: 'hello@example.com' },
                { label: 'Terms & Conditions', link: '/terms' },
                { label: 'Licence', link: '/licence' },
                { label: 'Elsewhere', link: 'https://example.com/elsewhere' },
            ],
            default_card_image: 'media://card-default.jpg',
            in_page_navigation: profile !== 'plain',
            logo,
            logo_size: { big: 150, zoomed: 40, favicon: 36, plain: '' }[profile],
            logo_size_mobile: profile === 'big' ? 64 : '',
            logo_zoom: profile === 'zoomed' ? 150 : 100,
            logo_underline: profile !== 'favicon',
            palette: {
                background: '#121220', banner_top: '#0E0B23', banner_bottom: '#2C1966', accent: '#EAB308',
                nav_text: '#FEE78A', nav_active_text: '#EAB308', body_text: '#E3E3DB', link_text: '#C5ADD2',
                divider: [
                    { color: '#2E1A6A', position: 0 }, { color: '#FF3D5A', position: 30 },
                    { color: '#FFB347', position: 60 }, { color: '#FFF3C2', position: 100 },
                ],
            },
            text_outline: { heading: 0.6, body: 0.6 },
            background_image: 'media://background.jpg',
            background_frame_opacity: 85,
            fonts: { logo: ['media://fonts/OpenSans-Regular.ttf'], navbar: ['media://fonts/OpenSans-Regular.ttf'] },
            font_size: { logo: profile === 'plain' ? '' : 40, navbar: 14 },
            cardview: { columns: { small: 2, medium: 2, large: 3, xlarge: 4 } },
            stores: [
                { name: 'Jinxxy', icon: 'media://icon-store.png' },
                { name: 'itch.io', icon: 'media://icon-store.png' },
                { name: 'Gumroad', icon: 'media://icon-store.png' },
                { name: 'Lemon Squeezy', icon: '' },
                { name: 'Sellfy', icon: 'media://icon-store.png' },
                { name: 'Etsy', icon: '' },
            ],
            ...extra,
        };
        this.yaml('themes/wingspread.yaml', settings);
        this.yaml('site.yaml', { title: profile === 'plain' ? 'Site' : 'SPACEDRAGON STYLE', author: { name: 'Test' } });
        if (profile === 'plain') this.yaml('admin-next.yaml', { ui: { branding: { favicon: '' } } });
        else this.yaml('admin-next.yaml', { ui: { branding: { favicon: FAVICON } } });
        this.profile = profile;
    }

    files(route, files) {
        for (const [name, bytes] of Object.entries(files)) this.write(path.join('pages', route, name), bytes);
    }

    buildPages(img, vid) {
        const jpg = (name) => ({ [name]: img[`photo-${name}`] ?? img['photo-wide.jpg'] });

        // Front page: UIkit icons, picked image icons of odd shapes, a text-only link.
        this.page('01.home', 'front', {
            title: 'Home',
            links: [
                { title: 'Instagram', url: 'https://instagram.com/', icon: 'instagram' },
                { title: 'YouTube', url: 'https://youtube.com/', icon: 'youtube' },
                { title: 'Wide icon', url: 'https://example.com/wide', icon: 'icon-wide.png' },
                { title: 'Tall icon', url: 'https://example.com/tall', icon: 'icon-tall.png' },
                { title: '', url: 'https://example.com/text', text: 'A text link with a long label that should wrap' },
                { title: 'Bluesky', url: 'https://bsky.app/', icon: 'bluesky', text: 'Bluesky' },
            ],
        }, '# Hello, I make things\n\nFind me and my work here.');
        this.files('01.home', { 'icon-wide.png': img['icon-wide.png'], 'icon-tall.png': img['icon-tall.png'] });

        // A text page full of things wider than a phone.
        const longWord = 'Supercalifragilisticexpialidocious'.repeat(4);
        const table = ['| ' + Array.from({ length: 12 }, (_, i) => `Column heading ${i + 1}`).join(' | ') + ' |',
            '|' + ' --- |'.repeat(12),
            '| ' + Array.from({ length: 12 }, (_, i) => `cell value number ${i + 1} with words`).join(' | ') + ' |'].join('\n');
        this.page('02.about', 'default', { title: 'About Me' }, [
            '## Profession', 'What I do for a living.', '',
            `A long unbroken word: ${longWord}`, '',
            `A long link: [https://example.com/${'very-long-path-segment-'.repeat(8)}](https://example.com/)`, '',
            table, '',
            '```', `const line = "${'a very long line of code that does not wrap by itself '.repeat(4)}";`, '```', '',
            '<iframe src="about:blank" width="1400" height="120" title="wide frame"></iframe>', '',
            '![A wide banner](wide-banner.jpg)', '',
            '> [!NOTE]', '> A note.', '', '> [!WARNING]', '> A warning.', '',
            '###### Heading six', '', '- list item', '- another item',
        ].join('\n'));
        this.files('02.about', { 'wide-banner.jpg': img['photo-wide.jpg'] });

        // Gallery: categories shown as tabs, as sections, picked in order, After Dark ones, and videos.
        this.page('03.gallery', 'gallery', { title: 'Gallery' }, 'Pictures and clips.');
        this.page('03.gallery/01.landscapes', 'gallery_category', {
            title: 'Landscapes',
            subcategories: { display: 'tab', items: [{ slug: '2026', afterdark: false }, { slug: '2025', afterdark: false }] },
        });
        this.files('03.gallery/01.landscapes', { ...jpg('wide.jpg'), ...jpg('tall.jpg'), ...jpg('square.jpg') });
        this.write('pages/03.gallery/01.landscapes/wide.jpg.meta.yaml', 'alt: A wide landscape\ndescription: "A caption for the wide landscape"\n');
        this.page('03.gallery/01.landscapes/01.2025', 'gallery_category', { title: '2025' });
        this.files('03.gallery/01.landscapes/01.2025', jpg('square.jpg'));
        this.page('03.gallery/01.landscapes/02.2026', 'gallery_category', { title: '2026' });
        this.files('03.gallery/01.landscapes/02.2026', { ...jpg('wide.jpg'), ...jpg('tall.jpg') });
        this.page('03.gallery/01.landscapes/02.2026/01.spring', 'gallery_category', { title: 'Spring' });
        this.files('03.gallery/01.landscapes/02.2026/01.spring', jpg('square.jpg'));

        this.page('03.gallery/02.events', 'gallery_category', {
            title: 'Events',
            subcategories: {
                display: 'section',
                items: [
                    { slug: 'concerts', afterdark: false, media: ['picked-b.jpg', 'picked-a.jpg'] },
                    { slug: 'late-shows', afterdark: true },
                ],
            },
        });
        this.files('03.gallery/02.events', { 'picked-a.jpg': img['photo-square.jpg'], 'picked-b.jpg': img['photo-tall.jpg'], ...jpg('wide.jpg') });
        this.page('03.gallery/02.events/01.concerts', 'gallery_category', { title: 'Concerts' });
        this.files('03.gallery/02.events/01.concerts', jpg('wide.jpg'));
        this.page('03.gallery/02.events/02.late-shows', 'gallery_category', { title: 'Late Shows', afterdark: true });
        this.files('03.gallery/02.events/02.late-shows', jpg('square.jpg'));

        this.page('03.gallery/03.after-dark', 'gallery_category', { title: 'After Dark', afterdark: true });
        this.files('03.gallery/03.after-dark', { ...jpg('tall.jpg'), ...jpg('square.jpg') });

        this.page('03.gallery/04.clips', 'gallery_category', { title: 'Clips', gallery: ['clip.webm', 'wide.jpg'] });
        this.files('03.gallery/04.clips', { 'clip.webm': vid['clip.webm'], ...jpg('wide.jpg') });

        // Products: every store through the dummy APIs, every price mode, After Dark items and categories.
        this.page('04.products', 'products', { title: 'Products', afterdark_categories: ['Nocturne'] }, 'Things I make and sell.');
        const product = (folder, header, body = 'A product description.\n\n===\n\n- Detail one\n- Detail two', files = {}) => {
            this.page(`04.products/${folder}`, 'product', { support: '/docs', ...header }, body);
            this.files(`04.products/${folder}`, files);
        };
        product('01.nebula-cloak', {
            title: 'Nebula Cloak', subtitle: 'Highest of Jinxxy and Gumroad', date: '2026-03-01',
            taxonomy: { category: ['Clothing'] },
            stores: [
                { store: 'Jinxxy', url: 'https://jinxxy.com/creator/nebula', product_id: 'jx-nebula' },
                { store: 'Gumroad', url: 'https://example.gumroad.com/l/aurora' },
            ],
            carousel: ['front.jpg', 'clip.webm', 'back.jpg'],
        }, undefined, { 'front.jpg': img['photo-wide.jpg'], 'back.jpg': img['photo-tall.jpg'], 'clip.webm': vid['clip.webm'] });
        product('02.comet-pin', {
            title: 'Comet Pin', subtitle: 'Lowest of itch.io and Lemon Squeezy', price_mode: 'lowest', date: '2026-03-02',
            taxonomy: { category: ['Accessories'] },
            stores: [
                { store: 'itch.io', url: 'https://maker.itch.io/comet', product_id: '4401' },
                { store: 'Lemon Squeezy', url: 'https://maker.lemonsqueezy.com/buy/eclipse', product_id: 'eclipse-kit' },
            ],
        }, undefined, { 'card.jpg': img['photo-square.jpg'] });
        product('03.eclipse-kit', {
            title: 'Eclipse Kit', subtitle: 'From Lemon Squeezy only', price_mode: 'source', price_source: 'lemonsqueezy', date: '2026-03-03',
            taxonomy: { category: ['Kits'] },
            stores: [
                { store: 'Jinxxy', url: 'https://jinxxy.com/creator/comet', product_id: 'jx-comet' },
                { store: 'Lemon Squeezy', url: 'https://maker.lemonsqueezy.com/buy/kit', product_id: '501' },
            ],
            background: 'image', background_override: 'kit-bg.jpg',
        }, undefined, { 'kit-bg.jpg': img['photo-wide.jpg'] });
        product('04.free-sticker', {
            title: 'Free Sticker', subtitle: 'A free itch.io download', date: '2026-03-04',
            taxonomy: { category: ['Accessories'] },
            stores: [{ store: 'itch.io', url: 'https://maker.itch.io/sticker', product_id: '4402' }],
            background: 'none',
        });
        product('05.starfield-print', {
            title: 'Starfield Print', subtitle: 'Sellfy, priced in euros', date: '2026-03-05',
            taxonomy: { category: ['Prints'] },
            stores: [{ store: 'Sellfy', url: `${SELLFY_STORE}/p/starfield/` }],
        });
        product('06.hand-made-thing', {
            title: 'Hand Made Thing', subtitle: 'Manual price', price: 9.99, date: '2026-03-06',
            taxonomy: { category: ['Clothing'] }, stores: [{ store: 'Etsy', url: 'https://etsy.com/listing/1' }],
        });
        product('07.unpriced', {
            title: 'An Unpriced Product With A Rather Long Name That Has To Wrap Somewhere Sensible',
            subtitle: 'No store and no price', date: '2026-03-07', taxonomy: { category: ['Prints'] }, stores: [],
        });
        product('08.midnight-lamp', {
            title: 'Midnight Lamp', subtitle: 'After Dark product', price: 45, afterdark: true, date: '2026-03-08',
            taxonomy: { category: ['Lighting'] }, stores: [{ store: 'Etsy', url: 'https://etsy.com/listing/2' }],
        });
        product('09.velvet-mask', {
            title: 'Velvet Mask', subtitle: 'In an After Dark category', price: 22, date: '2026-03-09',
            taxonomy: { category: ['Nocturne'] }, stores: [{ store: 'Etsy', url: 'https://etsy.com/listing/3' }],
        });

        // Documentation: chapters, nesting, and a product's support page.
        this.page('05.docs', 'docs', { title: 'Documentation' }, 'Guides and support.');
        this.page('05.docs/01.getting-started', 'chapter', { title: 'Getting Started' }, '### Chapter 1\n\n# Getting Started\n\nSet up.');
        this.page('05.docs/01.getting-started/01.installation', 'docs', { title: 'Installation' }, 'How to install.');
        this.page('05.docs/01.getting-started/02.configuration', 'docs', { title: 'Configuration' }, 'How to configure.');
        this.page('05.docs/01.getting-started/02.configuration/01.advanced', 'docs', { title: 'Advanced' }, 'Deeper settings.');
        this.page('05.docs/02.products', 'chapter', { title: 'Products' }, '### Chapter 2\n\n# Products');
        this.page('05.docs/02.products/01.nebula-cloak', 'docs', { title: 'Nebula Cloak' }, 'Care and sizing.');

        // A top-level After Dark page: switching After Dark on adds it to the navigation.
        this.page('06.lounge', 'default', { title: 'After Dark Lounge', afterdark: true }, 'Only after dark.');
        this.page('terms', 'default', { title: 'Terms & Conditions', visible: false }, 'Terms.');
        this.page('licence', 'default', { title: 'Licence', visible: false }, 'Licence.');
    }
}

module.exports = { Site, HOST };

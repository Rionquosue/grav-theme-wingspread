// Functions run inside the page (page.evaluate). Each returns plain data for the checks in run.cjs.

/**
 * The navigation bar's geometry and state. Rounded to whole pixels so two loads compare exactly.
 */
function header() {
    const h = document.querySelector('.ws-header');
    if (!h) return null;
    const bar = h.querySelector('.ws-header__bar');
    const r = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const cs = getComputedStyle(h);
    const bs = getComputedStyle(bar);
    const visible = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
    const title = h.querySelector('.ws-header__title .ws-logo__text');
    const img = h.querySelector('.ws-logo__image, .ws-logo__icon');
    return {
        // The page area: the body's width, which leaves out the reserved scrollbar gutter (scrollbar-gutter: stable).
        page: document.body.clientWidth,
        viewport: window.innerWidth,
        header: r(h),
        bar: r(bar),
        // The bar's 10% margins: from the header's edges to the bar's.
        padL: bar.getBoundingClientRect().left - h.getBoundingClientRect().left,
        padR: h.getBoundingClientRect().right - bar.getBoundingClientRect().right,
        logo: r(h.querySelector('.ws-header__logo')),
        logoImg: r(img),
        logoImgTransform: img ? getComputedStyle(img).transform : null,
        title: r(h.querySelector('.ws-header__title')),
        titleText: title?.textContent.trim(),
        titleFont: title ? getComputedStyle(title).fontFamily : null,
        // Lines of title text: the distinct line tops of the text itself (the link's padding and zoom don't count).
        titleLines: (() => {
            const text = title?.querySelector('.ws-logo__title');
            if (!text) return 0;
            const range = document.createRange();
            range.selectNodeContents(text);
            return new Set([...range.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
        })(),
        nav: r(h.querySelector('.ws-header__nav')),
        links: [...h.querySelectorAll('.uk-navbar-nav > li')].filter(visible).map((li) => li.textContent.trim()),
        // The scales the browser applied (worked out in CSS from the bar's width).
        navFit: Math.round(parseFloat(getComputedStyle(h.querySelector('.ws-logo__text')).zoom || '1') * 1000) / 1000,
        logoFit: (() => { const a = h.querySelector('.ws-logo:not(.ws-logo__text)'); return a ? Math.round(parseFloat(getComputedStyle(a).zoom || '1') * 1000) / 1000 : 1; })(),
        fitted: h.classList.contains('ws-nav-fitted'),
        collapsed: h.classList.contains('ws-nav-collapsed'),
        burger: visible(h.querySelector('.ws-burger')),
        linksShown: visible(h.querySelector('.uk-navbar-nav')),
        toggleIn: h.querySelector('.afterdark-toggle')?.closest('.ws-mobile-nav__afterdark, .ws-afterdark')?.className.split(' ').pop() ?? null,
        barOverflow: bar.scrollWidth - bar.clientWidth,
    };
}

/**
 * Anything that makes the page scroll sideways or reaches past the right edge of the page where nothing
 * clips it. Elements inside a box that clips them (overflow other than visible) are only reported when
 * that box itself sticks out.
 */
function overflow() {
    const doc = document.documentElement;
    const width = document.body.clientWidth;
    const out = [];
    const clipped = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const s = getComputedStyle(p);
            if (s.overflowX !== 'visible' || s.overflow === 'hidden' || s.contain.includes('paint')) {
                const b = p.getBoundingClientRect();
                if (b.right <= width + 1 && b.left >= -1) return true;
            }
        }
        return false;
    };
    for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('dialog:not([open]), [hidden], .uk-modal:not(.uk-open), .pswp, script, style, template')) continue;
        const s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        // Past the left edge only counts for elements without child elements: a list pulled left by a
        // negative margin (UIkit subnavs) has nothing drawn there, and its items are checked themselves.
        const pastLeft = b.left < -1 && el.childElementCount === 0;
        if ((b.right > width + 1 || pastLeft) && !clipped(el)) {
            const name = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
            out.push(`${name} [${Math.round(b.left)}–${Math.round(b.right)} of ${width}]`);
        }
    }
    return {
        scroll: Math.max(doc.scrollWidth, document.body.scrollWidth) - width,
        canScrollX: (() => { const x = window.scrollX; window.scrollTo(10000, window.scrollY); const moved = window.scrollX; window.scrollTo(x, window.scrollY); return moved; })(),
        offenders: [...new Set(out)].slice(0, 8),
    };
}

/** Media drawn cropped: object-fit cover (or fill that distorts) on images and videos, with the selector path. */
function cropped() {
    const out = [];
    for (const el of document.querySelectorAll('img, video')) {
        if (el.closest('[hidden], dialog:not([open])')) continue;
        const s = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const natural = el.naturalWidth ? el.naturalWidth / el.naturalHeight : el.videoWidth ? el.videoWidth / el.videoHeight : 0;
        const box = b.width / b.height;
        // Only a box whose shape differs from the media's crops (cover) or squashes it (fill).
        const differs = natural && Math.abs(natural - box) / natural > 0.03;
        if ((s.objectFit === 'cover' || s.objectFit === 'fill') && differs) {
            out.push({ cls: (el.parentElement?.className || '') + ' > ' + el.tagName.toLowerCase(), fit: s.objectFit, src: (el.currentSrc || el.src || '').split('/').pop() });
        }
    }
    return out;
}

module.exports = { header, overflow, cropped };

// In-page navigation: a click on a link to another page of the site fetches that page and swaps in its
// content (navigation lists, main area, footer, After Dark toggle), its page styles and any scripts it
// adds, instead of loading the whole page. Anything outside those parts, such as a live background,
// keeps running. Back and forward work as usual. Whatever can't be swapped falls back to a full load.
(() => {
  if (window.wsNavigateBound || !window.fetch || !window.DOMParser || !history.pushState) return;
  window.wsNavigateBound = true;

  // The parts of the page that are swapped, in the order they are looked up.
  const REGIONS = ['[data-afterdark-region="nav"]', '[data-afterdark-region="mobile-nav"]', '[data-afterdark-region="main"]', '.ws-footer', '.ws-afterdark'];
  // Paths that are never swapped: the admin and files that aren't pages.
  const SKIP_PATH = /\/admin(\/|$)|\.(?!html?$)[a-z0-9]{1,5}$/i;
  const PREFETCH_MS = 65;     // a pointer resting on a link this long fetches its page early
  const PREFETCH_KEEP_MS = 30000;

  const key = (url) => url.pathname + url.search;
  let current = key(location);
  let request = null;          // the navigation in flight, aborted by a newer one
  const prefetched = new Map(); // page key → { at, page: Promise<{url, html}> }

  history.scrollRestoration = 'manual';
  const saveScroll = () => history.replaceState({ ...(history.state || {}), wsScroll: [scrollX, scrollY] }, '');

  // The link a click or hover is on, when it leads to another page of this site that can be swapped.
  const swappable = (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!link || link.hasAttribute('download') || link.hasAttribute('uk-toggle') || 'wsReload' in link.dataset) return null;
    if (link.target && link.target !== '_self') return null;
    if (link.closest('.pswp')) return null;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) || SKIP_PATH.test(url.pathname)) return null;
    if (key(url) === current && url.hash) return null; // an anchor on this page: the browser handles it
    return url;
  };

  const fetchPage = (url, signal) => fetch(url.href, { credentials: 'same-origin', headers: { Accept: 'text/html' }, signal })
    .then((response) => {
      if (!(response.headers.get('content-type') || '').includes('text/html')) throw new Error('not a page');
      return response.text().then((html) => ({ url: new URL(response.url || url.href), html, ok: response.ok || response.status === 404 }));
    });

  const pageFor = (url, signal) => {
    const kept = prefetched.get(key(url));
    prefetched.delete(key(url));
    if (kept && performance.now() - kept.at < PREFETCH_KEEP_MS) return kept.page;
    return fetchPage(url, signal);
  };

  // Stylesheet links in the new page's order: kept ones stay, new ones go in where they belong and
  // are waited for, and the old page's own ones are removed once the content is swapped.
  const syncStylesheets = (doc) => {
    const have = new Map([...document.head.querySelectorAll('link[rel="stylesheet"]')].map((link) => [link.href, link]));
    const loads = [];
    let previous = null;
    for (const next of doc.head.querySelectorAll('link[rel="stylesheet"]')) {
      const href = new URL(next.getAttribute('href'), location.href).href;
      let link = have.get(href);
      if (link) {
        have.delete(href);
      } else {
        link = document.createElement('link');
        for (const { name, value } of next.attributes) link.setAttribute(name, value);
        loads.push(new Promise((resolve) => { link.onload = resolve; link.onerror = resolve; }));
        if (previous) previous.after(link); else document.head.prepend(link);
      }
      previous = link;
    }
    return { ready: Promise.all(loads), stale: [...have.values()] };
  };

  // The page's own <style> blocks in the head (fonts, background and colours) are replaced as a set.
  const syncPageStyles = (doc) => {
    const old = [...document.head.querySelectorAll(':scope > style')];
    const anchor = old[0] || [...document.head.querySelectorAll('link[rel="stylesheet"]')].pop();
    const fresh = [...doc.head.querySelectorAll(':scope > style')].map((style) => document.adoptNode(style));
    if (anchor) anchor.after(...fresh); else document.head.append(...fresh);
    old.forEach((style) => style.remove());
  };

  // Scripts the new page has that this one hasn't loaded yet, in order. Scripts already loaded are
  // told about the swap by the wingspread:navigate event instead of running again.
  const loadScripts = (doc) => {
    const have = new Set([...document.scripts].map((script) => script.src).filter(Boolean));
    return [...doc.querySelectorAll('script[src]')].reduce((chain, next) => {
      const src = new URL(next.getAttribute('src'), location.href).href;
      if (have.has(src)) return chain;
      have.add(src);
      return chain.then(() => new Promise((resolve) => {
        const script = document.createElement('script');
        for (const { name, value } of next.attributes) script.setAttribute(name, value);
        script.async = false;
        script.onload = resolve;
        script.onerror = resolve;
        document.body.append(script);
      }));
    }, Promise.resolve());
  };

  // Inline scripts inside swapped content don't run when moved in; they are copied so they do.
  const runInline = (root) => root.querySelectorAll('script:not([src])').forEach((old) => {
    const script = document.createElement('script');
    for (const { name, value } of old.attributes) script.setAttribute(name, value);
    script.textContent = old.textContent;
    old.replaceWith(script);
  });

  const closeOverlays = () => {
    const mobile = document.getElementById('ws-mobile-nav');
    if (mobile && !mobile.hidden) {
      mobile.hidden = true;
      document.querySelectorAll('[aria-controls="ws-mobile-nav"]').forEach((el) => el.setAttribute('aria-expanded', 'false'));
    }
  };

  const swap = (doc) => {
    const pairs = REGIONS.map((selector) => [document.querySelector(selector), doc.querySelector(selector)]);
    // Without a main area to swap (a page outside the theme's layout), the page is loaded in full.
    if (!pairs[2][0] || !pairs[2][1]) return false;

    closeOverlays();
    syncPageStyles(doc);
    pairs.forEach(([old, next]) => {
      if (old && next) {
        const adopted = document.adoptNode(next);
        old.replaceWith(adopted);
        runInline(adopted);
      } else if (old) {
        old.remove();
      }
    });

    document.title = doc.title;
    document.documentElement.lang = doc.documentElement.lang;
    // The new page's body classes, keeping the live background's own.
    const kept = [...document.body.classList].filter((name) => name.startsWith('constellationbg'));
    document.body.className = doc.body.className;
    document.body.classList.add(...kept);
    // A product view that was open is gone with the old content; UIkit's page lock goes with it.
    if (!document.querySelector('.uk-modal.uk-open')) {
      document.documentElement.classList.remove('uk-modal-page');
      document.body.style.removeProperty('overflow-y');
    }
    return true;
  };

  const scrollPage = (url, saved) => {
    const to = (x, y) => window.scrollTo({ left: x, top: y, behavior: 'instant' });
    if (saved) { to(saved[0], saved[1]); return; }
    const target = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (target && !target.classList.contains('uk-modal')) target.scrollIntoView(); else to(0, 0);
  };

  const navigate = async (url, { push, saved } = {}) => {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    document.documentElement.classList.add('ws-navigating');
    try {
      const page = await pageFor(url, controller.signal);
      if (controller.signal.aborted) return;
      if (!page.ok) throw new Error('page failed');
      const doc = new DOMParser().parseFromString(page.html, 'text/html');
      const sheets = syncStylesheets(doc);
      await sheets.ready;
      if (controller.signal.aborted) return;

      const shown = new URL(page.url);
      shown.hash = url.hash;
      if (push) {
        saveScroll();
        history.pushState({}, '', shown.href);
      }
      if (!swap(doc)) throw new Error('no main area');
      current = key(shown);
      sheets.stale.forEach((link) => link.remove());
      scrollPage(shown, saved);
      await loadScripts(doc);
      document.dispatchEvent(new CustomEvent('wingspread:navigate', { detail: { url: shown.href } }));
      document.dispatchEvent(new CustomEvent('constellationbg:scan'));
    } catch (error) {
      if (controller.signal.aborted) return;
      location.assign(url.href);
    } finally {
      if (request === controller) {
        request = null;
        document.documentElement.classList.remove('ws-navigating');
      }
    }
  };

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = swappable(event);
    if (!url) return;
    event.preventDefault();
    navigate(url, { push: true });
  });

  // A pointer resting on a link fetches its page, so the click swaps it in sooner.
  let hover = 0;
  document.addEventListener('pointerover', (event) => {
    clearTimeout(hover);
    if (event.pointerType !== 'mouse') return;
    const url = swappable(event);
    if (!url || key(url) === current || prefetched.has(key(url))) return;
    hover = setTimeout(() => {
      const page = fetchPage(url);
      page.catch(() => prefetched.delete(key(url)));
      prefetched.set(key(url), { at: performance.now(), page });
    }, PREFETCH_MS);
  });

  window.addEventListener('popstate', (event) => {
    const url = new URL(location.href);
    // Only the hash changed (such as a product view opening or closing): nothing to swap.
    if (key(url) === current) return;
    navigate(url, { saved: event.state?.wsScroll });
  });

  // Each history entry keeps its scroll position, for Back and Forward.
  let scrolling = 0;
  window.addEventListener('scroll', () => {
    clearTimeout(scrolling);
    scrolling = setTimeout(() => { if (!request) saveScroll(); }, 150);
  }, { passive: true });
  window.addEventListener('pagehide', saveScroll);
})();

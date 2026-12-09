// Fits the navigation bar's three boxes (logo, site title, navigation) on one line inside the bar, a
// fixed-width div 80% of the page wide with a 10% margin on each side:
//   1. the title and navigation shrink together, down to half size (--ws-nav-fit, 0.5 to 1);
//   2. only once they're at half size, the logo shrinks, down to 80% (--ws-logo-fit, 0.8 to 1);
//   3. if that still doesn't fit, the links collapse into the menu button and everything returns to
//      full size, so the logo and bar grow back (the title wraps between words, scaling down only if
//      a single word can't fit).
// The browser works out both scales from the bar's width (css/base.style.css), so resizing the window
// runs no script. This script only measures the boxes when their content changes (page, fonts, links,
// logo size), stores the numbers the CSS needs, and works out the width below which the links collapse.
// While resizing, it only switches the collapsed class when the width crosses that point.
(() => {
  if (window.wsNavFitBound) return;
  window.wsNavFitBound = true;
  const NAV_MIN = 0.5;
  const LOGO_MIN = 0.8;
  const SAFETY = 1; // px, as in --ws-room

  let collapseBelow = 0; // bar widths below this collapse the links into the menu button

  const parts = () => {
    const header = document.querySelector('.ws-header');
    const bar = header?.querySelector('.ws-header__bar');
    const logoBox = bar?.querySelector('.ws-header__logo');
    const titleBox = bar?.querySelector('.ws-header__title');
    const navBox = bar?.querySelector('.ws-header__nav');
    return header && bar && logoBox && titleBox && navBox ? { header, bar, logoBox, titleBox, navBox } : null;
  };

  let shown = null; // the state last announced: true = collapsed, false = links
  const setCollapsed = (header, collapsed) => {
    header.classList.add('ws-nav-fitted');
    header.classList.toggle('ws-nav-collapsed', collapsed);
    if (shown === collapsed) return;
    shown = collapsed;
    // js/header.js moves the After Dark switch between the bar and the menu on this event.
    document.dispatchEvent(new Event('wingspread:navfit'));
  };

  // Measures the boxes at full size and at their limits. Runs only when their content changes; the
  // scales are pinned inline while measuring and released afterwards, all before the next paint.
  const measure = () => {
    const p = parts();
    if (!p) return;
    const { header, bar, logoBox, titleBox, navBox } = p;
    const width = (el) => el.getBoundingClientRect().width;
    const pin = (nav, logo) => {
      header.style.setProperty('--ws-nav-fit', String(nav));
      header.style.setProperty('--ws-logo-fit', String(logo));
    };
    const wasCollapsed = header.classList.contains('ws-nav-collapsed');
    header.classList.add('ws-nav-fitted', 'ws-nav-measuring');

    // With the links showing: the room the three boxes need at each limit. The After Dark switch may be
    // in the menu (collapsed); it is measured in its place in the bar and put back.
    header.classList.remove('ws-nav-collapsed');
    const slot = navBox.querySelector('.ws-afterdark');
    const switchEl = document.querySelector('.ws-header .afterdark-toggle');
    const switchHome = switchEl && slot && switchEl.parentElement !== slot ? [switchEl.parentElement, switchEl.nextSibling] : null;
    if (switchHome) slot.prepend(switchEl);
    const need = (nav, logo) => {
      pin(nav, logo);
      return width(logoBox) + width(titleBox) + width(navBox);
    };
    const full = need(1, 1);
    const navHalf = need(NAV_MIN, 1);
    const allMin = need(NAV_MIN, LOGO_MIN);
    const navK = Math.max((full - navHalf) / (1 - NAV_MIN), 0.001);
    const logoK = (navHalf - allMin) / (1 - LOGO_MIN);

    if (switchHome) switchHome[0].insertBefore(switchEl, switchHome[1]);

    // Collapsed: the logo and menu button at full size, and the title's longest word.
    header.classList.add('ws-nav-collapsed');
    pin(1, 1);
    const toggle = navBox.querySelector('.ws-afterdark > .afterdark-toggle');
    const title = titleBox.querySelector('.ws-logo__title');
    let word = 0;
    if (title) {
      title.style.width = 'min-content';
      word = width(title);
      title.style.width = '';
    }
    const beside = width(logoBox) + width(navBox) - (toggle ? width(toggle) : 0);

    header.style.removeProperty('--ws-nav-fit');
    header.style.removeProperty('--ws-logo-fit');
    header.style.setProperty('--ws-fit-nav-c', String(full - navK));
    header.style.setProperty('--ws-fit-nav-k', String(navK));
    header.style.setProperty('--ws-fit-logo-c', String(navHalf));
    header.style.setProperty('--ws-fit-logo-k', String(Math.max(logoK, 0.001)));
    header.style.setProperty('--ws-fit-title-c', String(beside));
    header.style.setProperty('--ws-fit-title-k', String(Math.max(word, 1)));
    // Without a logo to shrink, the links collapse once the title and navigation reach half size.
    collapseBelow = (logoK > 0.01 ? allMin : navHalf) + SAFETY;

    header.classList.remove('ws-nav-measuring');
    header.classList.toggle('ws-nav-collapsed', wasCollapsed);
    setCollapsed(header, bar.clientWidth < collapseBelow);
  };

  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; measure(); });
  };

  measure();

  // Resizing: the CSS rescales by itself; only crossing the collapse point switches the class. The
  // observer reports the bar's width without making the browser lay the page out again.
  const header = document.querySelector('.ws-header');
  const bar = header?.querySelector('.ws-header__bar');
  if (bar) {
    new ResizeObserver(([entry]) => {
      setCollapsed(header, entry.contentRect.width < collapseBelow);
    }).observe(bar);
  }

  // Content changes that change the boxes' sizes.
  document.fonts?.ready.then(queue);
  document.fonts?.addEventListener?.('loadingdone', queue);
  window.addEventListener('load', queue);
  document.querySelectorAll('.ws-header img').forEach((img) => {
    if (!img.complete) img.addEventListener('load', queue, { once: true });
  });
  document.addEventListener('wingspread:navigate', queue);
  document.addEventListener('afterdark:change', queue);
  // The logo has its own size on narrow screens, and the After Dark switch its own spacing there.
  window.matchMedia('(max-width: 959px)').addEventListener('change', queue);
  // Links added or removed in the bar (After Dark, in-page navigation).
  const links = document.querySelector('.ws-header .uk-navbar-nav');
  if (links) new MutationObserver(queue).observe(links, { childList: true, subtree: true, characterData: true });
})();

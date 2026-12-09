// Fits the navigation bar's three boxes (logo, site title, navigation) on one line between the 10% gaps:
//   1. the title and navigation shrink together, down to half size (--ws-nav-fit, 0.5 to 1);
//   2. only once they're at half size, the logo shrinks, down to 80% (--ws-logo-fit, 0.8 to 1);
//   3. if that still doesn't fit, the links collapse into the menu button and everything returns to
//      full size, so the logo and bar grow back (the title wraps between words, scaling down only if
//      a single word can't fit).
// Every fit measures the boxes at full size first, so the same page width always gives the same result,
// whatever the previous state, page or category was.
(() => {
  if (window.wsNavFitBound) return;
  window.wsNavFitBound = true;
  const NAV_MIN = 0.5;
  const LOGO_MIN = 0.8;
  const round = (v) => Math.floor(v * 1000) / 1000;

  const set = (header, nav, logo, collapsed) => {
    header.style.setProperty('--ws-nav-fit', String(nav));
    header.style.setProperty('--ws-logo-fit', String(logo));
    header.classList.add('ws-nav-fitted');
    header.classList.toggle('ws-nav-collapsed', collapsed);
    // js/header.js moves the After Dark switch between the bar and the menu on this event.
    document.dispatchEvent(new Event('wingspread:navfit'));
  };

  // Collapsed: full size. The title wraps between words beside the menu button; only if its longest
  // word still can't fit does the title scale down, just enough.
  const collapse = (header, titleBox) => {
    set(header, 1, 1, true);
    const title = titleBox.firstElementChild;
    if (!title) return;
    const room = titleBox.clientWidth;
    const needed = title.scrollWidth;
    if (room > 0 && needed > room + 0.5) {
      header.style.setProperty('--ws-nav-fit', String(round(room / needed)));
    }
  };

  const fit = () => {
    const header = document.querySelector('.ws-header');
    const bar = header?.querySelector('.ws-header__bar');
    const logoBox = bar?.querySelector('.ws-header__logo');
    const titleBox = bar?.querySelector('.ws-header__title');
    const navBox = bar?.querySelector('.ws-header__nav');
    if (!header || !bar || !logoBox || !titleBox || !navBox) return;

    // Full size, links showing, title on one line.
    set(header, 1, 1, false);
    const title = titleBox.firstElementChild;
    const style = getComputedStyle(bar);
    const available = bar.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const navStyle = getComputedStyle(navBox);
    const navFixed = parseFloat(navStyle.paddingLeft); // the space kept before the navigation
    const logoW = logoBox.getBoundingClientRect().width;
    const titleW = title ? title.getBoundingClientRect().width : 0;
    const navW = navBox.getBoundingClientRect().width - navFixed;
    const shrinkable = titleW + navW;

    let nav = 1;
    let logo = 1;
    if (logoW + shrinkable + navFixed > available) {
      nav = shrinkable > 0 ? round((available - navFixed - logoW) / shrinkable) : 1;
      if (nav < NAV_MIN) {
        nav = NAV_MIN;
        logo = logoW > 0 ? round((available - navFixed - shrinkable * NAV_MIN) / logoW) : 1;
      }
    }
    if (logo < LOGO_MIN) {
      collapse(header, titleBox);
      return;
    }
    set(header, nav, logo, false);
    // Guard against rounding: if anything still spills over, collapse rather than overflow.
    if (bar.scrollWidth > bar.clientWidth + 0.5) collapse(header, titleBox);
  };

  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fit(); });
  };

  fit();
  let width = 0;
  const bar = document.querySelector('.ws-header .ws-header__bar');
  if (bar) {
    new ResizeObserver(([entry]) => {
      // Only a change in the bar's width needs a new fit (the fit itself changes the content).
      if (Math.abs(entry.contentRect.width - width) < 0.5) return;
      width = entry.contentRect.width;
      queue();
    }).observe(bar);
  }
  document.fonts?.ready.then(queue);
  document.fonts?.addEventListener?.('loadingdone', queue);
  window.addEventListener('load', queue);
  document.querySelectorAll('.ws-header img').forEach((img) => {
    if (!img.complete) img.addEventListener('load', queue, { once: true });
  });
  document.addEventListener('wingspread:navigate', queue);
  // Switching After Dark swaps the navigation links, which changes what has to fit.
  document.addEventListener('afterdark:change', queue);
})();

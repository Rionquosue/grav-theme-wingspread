// On desktop the navigation bar stays on one line. When the logo, links and After Dark switch don't fit,
// their texts shrink together (the --ws-nav-fit scale on the header) just enough to fit; the logo image,
// spacing and order stay as they are. Narrow screens use the menu button instead, so nothing is scaled.
(() => {
  if (window.wsNavFitBound) return;
  window.wsNavFitBound = true;
  const desktop = window.matchMedia('(min-width: 960px)');
  const MIN = 0.5;      // never smaller than half size
  const SPACE = 20;     // kept between the logo and the links, in px
  const TEXTS = '.ws-logo__text, .ws-nav__label, .ws-afterdark .afterdark-toggle__legend';

    const fit = () => {
    const header = document.querySelector('.ws-header');
    const bar = header?.querySelector('.uk-navbar');
    const left = bar?.querySelector('.uk-navbar-left');
    const right = bar?.querySelector('.uk-navbar-right');

    if (!header) return;

    header.classList.remove('ws-nav-collapsed');
    document.dispatchEvent(new Event('wingspread:navfit'));
    header.style.removeProperty('--ws-nav-fit');

    if (!desktop.matches || !left || !right) return;

    let scale = 1;

    for (let pass = 0; pass < 3; pass++) {
      const style = getComputedStyle(bar);
      const available = bar.clientWidth
        - parseFloat(style.paddingLeft)
        - parseFloat(style.paddingRight)
        - SPACE;

      const needed = left.getBoundingClientRect().width
        + right.getBoundingClientRect().width;

      if (needed <= available + 0.5) break;

      const texts = [...header.querySelectorAll(TEXTS)]
        .reduce((sum, el) => sum + el.getBoundingClientRect().width, 0);

      if (texts <= 0) break;

      const next = Math.max(
        MIN, scale * (available - (needed - texts)) / texts
      );

      if (next >= scale) break;

      scale = Math.floor(next * 1000) / 1000;
      header.style.setProperty('--ws-nav-fit', String(scale));

      if (scale === MIN) break;
    }

    const style = getComputedStyle(bar);
    const available = bar.clientWidth
      - parseFloat(style.paddingLeft)
      - parseFloat(style.paddingRight)
      - SPACE;

    const needed = left.getBoundingClientRect().width
      + right.getBoundingClientRect().width;

    header.classList.toggle(
      'ws-nav-collapsed',
      needed > available + 0.5
    );

    document.dispatchEvent(new Event('wingspread:navfit'));
  };
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fit(); });
  };

  // The page's visible width (scrollbar excluded) for the header to size itself by (see base.style.css),
  // instead of the width of the body or wrapper, which content wider than the page can change.
  const root = document.documentElement;
  const pageWidth = () => {
    const w = root.clientWidth + 'px';
    if (root.style.getPropertyValue('--ws-page-width') === w) return false;
    root.style.setProperty('--ws-page-width', w);
    return true;
  };
  pageWidth();
  new ResizeObserver(() => { if (pageWidth()) queue(); }).observe(root);
  window.addEventListener('resize', pageWidth);

  fit();
  let width = 0;
  const bar = document.querySelector('.ws-header .uk-navbar-container');
  if (bar) {
    new ResizeObserver(([entry]) => {
      // Only a change in the bar's width needs a new fit (the fit itself changes the content).
      if (Math.abs(entry.contentRect.width - width) < 0.5) return;
      width = entry.contentRect.width;
      queue();
    }).observe(bar);
  }
  desktop.addEventListener('change', queue);
  document.fonts?.ready.then(queue);
  window.addEventListener('load', queue);
  document.addEventListener('wingspread:navigate', queue);
  // Switching After Dark swaps the navigation links, which changes what has to fit.
  document.addEventListener('afterdark:change', queue);
})();

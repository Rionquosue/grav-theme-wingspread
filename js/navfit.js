// The navigation bar's layout and sizes are CSS (css/base.style.css): a fixed-width flex row, logo and
// title on the left and navigation on the right, all at full size. This script only acts at the two
// thresholds the CSS can't detect:
//   1. the boxes collide at full size: it sets --ws-fit, the share of the bar's width (cqw) equal to
//      full size at that width, and the CSS shrinks them with the bar from there;
//   2. they still collide at their smallest: it collapses the links into the menu button, and shows
//      them again once the bar is wider than the width they needed.
(() => {
  if (window.wsNavFitBound) return;
  window.wsNavFitBound = true;
  const header = document.querySelector('.ws-header');
  const bar = header?.querySelector('.ws-header__bar');
  if (!bar) return;

  let openAt = 0; // while collapsed: the bar width the links need
  let shown = null;
  const set = (collapsed) => {
    header.classList.add('ws-nav-fitted');
    header.classList.toggle('ws-nav-collapsed', collapsed);
    if (shown === collapsed) return;
    shown = collapsed;
    // js/header.js moves the After Dark switch between the bar and the menu on this event.
    document.dispatchEvent(new Event('wingspread:navfit'));
  };
  // The three boxes can't shrink below their content, so they collide when their widths add up to more
  // than the bar. Only the boxes count: anything else that reaches past the bar's edge (the logo's
  // zoom, a link's underline, a positioned part of the After Dark switch) is drawing, not a collision.
  const boxes = [...bar.querySelectorAll(':scope > :is(.ws-header__logo, .ws-header__title, .ws-header__nav)')];
  const needed = () => boxes.reduce((sum, box) => sum + box.getBoundingClientRect().width, 0);
  const overflows = () => needed() > bar.clientWidth + 1;

  const fit = () => {
    header.style.removeProperty('--ws-fit');
    set(false);
    openAt = 0;
    if (!overflows()) return; // full size fits
    const em = parseFloat(getComputedStyle(bar).fontSize);
    header.style.setProperty('--ws-fit', `${(100 * em) / needed()}cqw`);
    if (overflows()) { openAt = needed(); set(true); }
  };

  new ResizeObserver(() => {
    if (openAt ? bar.clientWidth >= openAt : overflows()) fit();
  }).observe(bar);

  // Content changes that change what the boxes need: fit again once each.
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fit(); });
  };
  fit();
  document.fonts?.ready.then(queue);
  window.addEventListener('load', queue);
  document.addEventListener('wingspread:navigate', queue);
  document.addEventListener('afterdark:change', queue);
  const links = header.querySelector('.uk-navbar-nav');
  if (links) new MutationObserver(queue).observe(links, { childList: true, subtree: true, characterData: true });
})();

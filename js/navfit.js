// The navigation bar's layout and sizes are all CSS (css/base.style.css): a fixed-width flex row whose
// boxes scale with its width. This script only switches the links into the menu button when they no
// longer fit in the bar, and back once the bar is wider than the width at which they stopped fitting.
(() => {
  if (window.wsNavFitBound) return;
  window.wsNavFitBound = true;
  const header = document.querySelector('.ws-header');
  const bar = header?.querySelector('.ws-header__bar');
  if (!bar) return;

  let openAt = 0; // the bar width the links need; 0 = not collapsed
  let shown = null;
  const set = (collapsed) => {
    header.classList.add('ws-nav-fitted');
    header.classList.toggle('ws-nav-collapsed', collapsed);
    if (shown === collapsed) return;
    shown = collapsed;
    // js/header.js moves the After Dark switch between the bar and the menu on this event.
    document.dispatchEvent(new Event('wingspread:navfit'));
  };
  const overflows = () => bar.scrollWidth > bar.clientWidth + 1;

  // Shows the links, and collapses them again if they overflow the bar.
  const check = () => {
    set(false);
    if (overflows()) { openAt = bar.scrollWidth; set(true); } else openAt = 0;
  };

  new ResizeObserver(() => {
    if (openAt ? bar.clientWidth >= openAt : overflows()) check();
  }).observe(bar);

  // Content changes that change what the links need: recheck once each.
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; check(); });
  };
  check();
  document.fonts?.ready.then(queue);
  window.addEventListener('load', queue);
  document.addEventListener('wingspread:navigate', queue);
  document.addEventListener('afterdark:change', queue);
  const links = header.querySelector('.uk-navbar-nav');
  if (links) new MutationObserver(queue).observe(links, { childList: true, subtree: true, characterData: true });
})();

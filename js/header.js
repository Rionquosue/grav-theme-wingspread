// On narrow screens the After Dark switch moves from the navigation bar into the menu under the burger
// button, where it has room, and moves back when the screen widens. Only the switch moves: its dialogs
// stay in the bar's After Dark area, so they can open while the menu is closed. After an in-page
// navigation the bar holds the new page's switch, which replaces the one in the menu.
(() => {
  if (window.wsHeaderBound) return;
  window.wsHeaderBound = true;
  const narrow = window.matchMedia('(max-width: 959px)');
  const place = () => {
    const bar = document.querySelector('.ws-afterdark');
    const menu = document.querySelector('.ws-mobile-nav__afterdark');
    if (!bar || !menu) return;
    const fresh = bar.querySelector(':scope > .afterdark-toggle');
    if (fresh) menu.querySelectorAll('.afterdark-toggle').forEach((old) => old.remove());
    const toggle = fresh || menu.querySelector('.afterdark-toggle');
    if (!toggle) return;
    // Once js/navfit.js has fitted the bar, its collapsed state decides; before that, the screen width.
    const header = document.querySelector('.ws-header');
    const collapsed = header?.classList.contains('ws-nav-fitted')
      ? header.classList.contains('ws-nav-collapsed')
      : narrow.matches;
    if (collapsed) {
      if (toggle.parentElement !== menu) menu.append(toggle);
    } else if (toggle.parentElement !== bar) {
      bar.prepend(toggle);
    }
  };
  place();
  narrow.addEventListener('change', place);
  document.addEventListener('wingspread:navfit', place);
  document.addEventListener('wingspread:navigate', place);
})();

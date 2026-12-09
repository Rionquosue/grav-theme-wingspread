// Collapses the navigation bar into the menu button when its three boxes (logo, title, navigation)
// don't fit the bar's full width. CSS does all the collapsing (.ws-header--collapsed in
// partials/navbar-collapse.css.twig); this only measures. Without it, the breakpoint Twig estimates
// (partials/navbar-breakpoint.html.twig) stands in.
(() => {
  const header = document.querySelector('.ws-header');
  const bar = header && header.querySelector('.ws-header__bar');
  if (!bar) {
    return;
  }
  header.classList.add('ws-header--measured');

  // The boxes are measured expanded: the class comes off and goes back on before the page is painted.
  // Expanded, none of them shrinks below its content, so their widths are what the bar needs.
  const fit = () => {
    header.classList.remove('ws-header--collapsed');
    let need = 0;
    for (const box of bar.querySelectorAll(':scope > .ws-header__logo, :scope > .ws-header__title, :scope > .ws-header__nav')) {
      need += box.getBoundingClientRect().width;
    }
    header.classList.toggle('ws-header--collapsed', need > bar.getBoundingClientRect().width + 0.5);
  };

  fit();

  // Again whenever the bar's width or the boxes' content can change.
  let width = 0;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width !== width) {
      width = entry.contentRect.width;
      fit();
    }
  }).observe(bar);
  document.fonts?.ready.then(fit);
  document.fonts?.addEventListener('loadingdone', fit);
  for (const img of bar.querySelectorAll('img')) {
    if (!img.complete) {
      img.addEventListener('load', fit, { once: true });
    }
  }
  // In-page navigation swaps the links and the After Dark switch.
  document.addEventListener('wingspread:navigate', fit);
})();

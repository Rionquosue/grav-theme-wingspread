// Improves the menu, which works without it: the checkbox opens and closes it, and a click or tap
// outside closes it (a label behind it; partials/navbar-collapse.css.twig). This adds what HTML and CSS
// can't: Escape closes it, Enter opens it like a button, and screen readers hear a menu button that is
// expanded or collapsed.
(() => {
  const toggle = document.getElementById('ws-nav-toggle');
  const menu = document.getElementById('ws-mobile-nav');
  if (!toggle || !menu) {
    return;
  }

  const sync = () => toggle.setAttribute('aria-expanded', String(toggle.checked));
  const close = () => {
    toggle.checked = false;
    sync();
  };

  toggle.setAttribute('role', 'button');
  sync();
  toggle.addEventListener('change', sync);
  // A button opens with Enter as well as Space.
  toggle.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      toggle.click();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.checked) {
      const focusInMenu = menu.contains(document.activeElement);
      close();
      if (focusInMenu) {
        toggle.focus();
      }
    }
  });

  // In-page navigation closes the menu itself.
  document.addEventListener('wingspread:navigate', sync);
})();

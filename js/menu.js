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

// Improves the sub-menus (partials/base.html.twig), which work without it: their buttons are checkboxes,
// and the bar's dropdowns also open on hover and keyboard focus. This adds closing on Escape (also a
// dropdown the keyboard or the pointer opened) or a click outside, one bar dropdown open at a time, and the buttons'
// expanded state for screen readers. Listeners are on the document: In-page Navigation and After Dark
// replace the menus.
(() => {
  const TOGGLE = '.ws-sub-toggle';
  const DISMISSED = 'ws-nav__parent--dismissed';

  const prepare = () => {
    document.querySelectorAll(TOGGLE).forEach((toggle) => {
      toggle.setAttribute('role', 'button');
      toggle.setAttribute('aria-expanded', String(toggle.checked));
    });
  };
  const close = (toggle) => {
    toggle.checked = false;
    toggle.setAttribute('aria-expanded', 'false');
  };
  const barToggles = () => document.querySelectorAll('.uk-navbar-nav ' + TOGGLE);

  prepare();
  document.addEventListener('wingspread:navigate', prepare);
  const header = document.querySelector('.ws-header');
  if (header) {
    new MutationObserver(prepare).observe(header, { childList: true, subtree: true });
  }

  document.addEventListener('change', (event) => {
    const toggle = event.target;
    if (!(toggle instanceof HTMLInputElement) || !toggle.matches(TOGGLE)) {
      return;
    }
    toggle.setAttribute('aria-expanded', String(toggle.checked));
    if (toggle.checked && toggle.closest('.uk-navbar-nav')) {
      barToggles().forEach((other) => other !== toggle && close(other));
    }
  });

  // A button opens with Enter as well as Space.
  document.addEventListener('keydown', (event) => {
    const toggle = event.target;
    if (event.key === 'Enter' && toggle instanceof HTMLInputElement && toggle.matches(TOGGLE)) {
      event.preventDefault();
      toggle.click();
    }
  });

  // Escape closes the bar's dropdown the keyboard is in, whether its button opened it or focus did,
  // and returns to the button. (In the collapsed menu, Escape closes the whole menu.)
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') {
      return;
    }
    const item = document.activeElement && document.activeElement.closest('.uk-navbar-nav .ws-nav__parent');
    barToggles().forEach((toggle) => toggle.checked && close(toggle));
    if (item) {
      item.classList.add(DISMISSED);
      item.querySelector(TOGGLE).focus();
    }
  });
  // Until the keyboard leaves it, or the pointer comes onto it from outside.
  const undismiss = (event) => {
    const item = event.target.closest && event.target.closest('.' + DISMISSED);
    if (item && !item.contains(event.relatedTarget)) {
      item.classList.remove(DISMISSED);
    }
  };
  document.addEventListener('focusout', undismiss);
  document.addEventListener('mouseover', undismiss);
  document.addEventListener('change', (event) => {
    const item = event.target.closest && event.target.closest('.' + DISMISSED);
    if (item && event.target.checked) {
      item.classList.remove(DISMISSED);
    }
  });

  // A click outside closes the bar's open dropdown.
  document.addEventListener('click', (event) => {
    barToggles().forEach((toggle) => {
      if (toggle.checked && !toggle.closest('li').contains(event.target)) {
        close(toggle);
      }
    });
  });
})();

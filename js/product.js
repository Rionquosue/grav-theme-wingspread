// Mouse-wheel zoom on product carousel images, centred on the pointer.
// While zoomed, dragging pans the image instead of changing slide.
const MAX_SCALE = 5;
const WHEEL_SPEED = 0.002;   // scale factor per pixel of wheel delta
const LINE_HEIGHT = 33;      // pixels per line when the browser reports wheel deltas in lines

const zoomState = new WeakMap();

const clampOffset = (value, size, scale) => Math.min(0, Math.max(size * (1 - scale), value));

const apply = (frame) => {
  const { img, scale, x, y } = zoomState.get(frame);
  img.style.transform = scale === 1 ? '' : `translate(${x}px, ${y}px) scale(${scale})`;
  frame.classList.toggle('ws-product__zoom--active', scale > 1);
};

const reset = (frame) => {
  zoomState.set(frame, { img: frame.querySelector('img'), scale: 1, x: 0, y: 0 });
  apply(frame);
};

const bindZoom = (frame) => {
  reset(frame);
  frame.querySelector('img').draggable = false;

  frame.addEventListener('wheel', (event) => {
    event.preventDefault();
    const state = zoomState.get(frame);
    const delta = event.deltaY * (event.deltaMode === 1 ? LINE_HEIGHT : 1);
    const scale = Math.min(MAX_SCALE, Math.max(1, state.scale * Math.exp(-delta * WHEEL_SPEED)));
    const rect = frame.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    // Keep the point under the pointer fixed, and keep the image covering the frame.
    const ratio = scale / state.scale;
    Object.assign(state, {
      scale,
      x: clampOffset(px - (px - state.x) * ratio, rect.width, scale),
      y: clampOffset(py - (py - state.y) * ratio, rect.height, scale),
    });
    apply(frame);
  }, { passive: false });

  let drag = null;
  frame.addEventListener('pointerdown', (event) => {
    const state = zoomState.get(frame);
    if (state.scale === 1 || event.button !== 0) return;
    event.stopPropagation();   // keep the slideshow from treating this as a swipe
    event.preventDefault();
    frame.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: state.x, y: state.y };
    frame.classList.add('ws-product__zoom--dragging');
  });
  frame.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const state = zoomState.get(frame);
    const rect = frame.getBoundingClientRect();
    state.x = clampOffset(drag.x + event.clientX - drag.startX, rect.width, state.scale);
    state.y = clampOffset(drag.y + event.clientY - drag.startY, rect.height, state.scale);
    apply(frame);
  });
  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    frame.classList.remove('ws-product__zoom--dragging');
  };
  frame.addEventListener('pointerup', endDrag);
  frame.addEventListener('pointercancel', endDrag);
};

// Zoom resets when a slide is left.
const bindCarousel = (carousel) => {
  UIkit.util.on(carousel, 'itemhidden', (event) => {
    const frame = event.target.querySelector?.('.ws-product__zoom');
    if (frame) reset(frame);
  });
  // The thumbnails link to their slides for when JavaScript doesn't run (see product-detail.html.twig);
  // here UIkit shows the slide instead, so the link isn't followed.
  carousel.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('.ws-product__thumbs a')) event.preventDefault();
  });
};

// Zoom resets when the product modal closes, and the URL hash follows the open product so it can be shared.
const bindModal = (modal) => {
  UIkit.util.on(modal, 'show', (event) => {
    if (event.target === modal) history.replaceState(null, '', '#' + modal.id);
  });
  UIkit.util.on(modal, 'hidden', (event) => {
    if (event.target !== modal) return;
    modal.querySelectorAll('.ws-product__zoom').forEach(reset);
    if (location.hash === '#' + modal.id) history.replaceState(null, '', location.pathname + location.search);
  });
};

const openProductFromHash = () => {
  const modal = location.hash ? document.getElementById(location.hash.slice(1)) : null;
  if (modal?.classList.contains('ws-product-modal')) UIkit.modal(modal).show();
};

// Binds each element once, so it can run again on markup swapped in by After Dark.
const bindOnce = (selector, bind) => {
  for (const element of document.querySelectorAll(selector)) {
    if ('wsBound' in element.dataset) continue;
    element.dataset.wsBound = '';
    bind(element);
  }
};

const initProducts = () => {
  bindOnce('.ws-product__zoom', bindZoom);
  bindOnce('.ws-product__carousel', bindCarousel);
  bindOnce('.ws-product-modal', bindModal);
};

initProducts();
openProductFromHash();
window.addEventListener('hashchange', openProductFromHash);
document.addEventListener('afterdark:change', initProducts);
document.addEventListener('wingspread:navigate', () => { initProducts(); openProductFromHash(); });

// Store filters and sorting. Each card's wrapper carries its title, tagline, categories,
// stores, price, sales and release date as data attributes.
const FLOAT_MS = 100;   // cards float to their new place over this long

const cardData = (item) => ({
  text: `${item.dataset.title} ${item.dataset.tagline}`.toLowerCase(),
  categories: JSON.parse(item.dataset.categories || '[]'),
  stores: JSON.parse(item.dataset.stores || '[]'),
  price: item.dataset.price === '' ? null : Number(item.dataset.price),
  sales: Number(item.dataset.sales || 0),
  released: Number(item.dataset.released || 0),
});

const pressed = (root, filter) =>
  [...root.querySelectorAll(`.ws-toggle[data-filter="${filter}"][aria-pressed="true"]`)].map((b) => b.dataset.value);

const number = (input) => (input.value === '' ? null : Number(input.value));

// Products without a price go last whichever way prices are sorted.
const SORTS = {
  'price-desc': (a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity),
  'price-asc': (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
  popular: (a, b) => b.sales - a.sales,
  recent: (a, b) => b.released - a.released,
};

const applyStore = (store, animate) => {
  const grid = store.querySelector('.ws-products');
  const items = [...grid.children];
  const data = new Map(items.map((item) => [item, cardData(item)]));
  const search = store.querySelector('.ws-store__search').value.trim().toLowerCase();
  const categories = pressed(store, 'category');
  const stores = pressed(store, 'store');
  const free = pressed(store, 'free').length > 0;
  const min = number(store.querySelector('.ws-store__min'));
  const max = number(store.querySelector('.ws-store__max'));
  const sort = SORTS[store.querySelector('.ws-store__sort').value] ?? SORTS.recent;

  // Where each visible card is now, to float it from there.
  const before = new Map(items.filter((item) => !item.hidden).map((item) => [item, item.getBoundingClientRect()]));

  for (const item of items) {
    const d = data.get(item);
    item.hidden = !(
      (search === '' || d.text.includes(search))
      && categories.every((c) => d.categories.includes(c))
      && stores.every((s) => d.stores.includes(s))
      && (!free || d.price === 0)
      && (min === null || (d.price !== null && d.price >= min))
      && (max === null || (d.price !== null && d.price <= max))
    );
  }
  // A stable sort keeps the page's own order between equal cards.
  items.sort((a, b) => sort(data.get(a), data.get(b))).forEach((item) => grid.append(item));

  if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const item of items) {
    if (item.hidden) continue;
    const from = before.get(item);
    const to = item.getBoundingClientRect();
    const keyframes = from
      ? [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }]
      : [{ opacity: 0 }, { opacity: 1 }];
    item.animate(keyframes, { duration: FLOAT_MS, easing: 'ease-out' });
  }
};

const bindStore = (store) => {
  store.addEventListener('click', (event) => {
    const toggle = event.target.closest('.ws-toggle');
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(toggle.getAttribute('aria-pressed') !== 'true'));
    applyStore(store, true);
  });
  store.addEventListener('input', (event) => {
    if (event.target.matches('.ws-store__search, .ws-store__min, .ws-store__max')) applyStore(store, true);
  });
  store.addEventListener('change', (event) => {
    if (event.target.matches('.ws-store__sort')) applyStore(store, true);
  });
  applyStore(store, false);
};

const initStores = () => bindOnce('.ws-store', bindStore);

initStores();
document.addEventListener('afterdark:change', initStores);
document.addEventListener('wingspread:navigate', initStores);

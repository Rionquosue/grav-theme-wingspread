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

// Category dropdown: shows only the cards in the chosen category.
// Listens on the document, so it keeps working on markup swapped in by After Dark.
document.addEventListener('change', (event) => {
  if (event.target.id !== 'ws-products-category') return;
  const grid = document.querySelector('.ws-products');
  const category = event.target.value;
  for (const item of grid.children) {
    item.hidden = category !== '' && !JSON.parse(item.dataset.categories).includes(category);
  }
  UIkit.update(grid);
});

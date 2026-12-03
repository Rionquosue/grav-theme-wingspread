// Mouse-wheel zoom on product carousel images, centred on the pointer.
const MAX_SCALE = 5;
const STEP = 1.2;

const zoomState = new WeakMap();

const apply = (img, { scale, x, y }) => {
  img.style.transform = scale === 1 ? '' : `translate(${x}px, ${y}px) scale(${scale})`;
  img.closest('.ws-product__zoom').classList.toggle('ws-product__zoom--active', scale > 1);
};

const reset = (img) => {
  zoomState.set(img, { scale: 1, x: 0, y: 0 });
  apply(img, zoomState.get(img));
};

for (const frame of document.querySelectorAll('.ws-product__zoom')) {
  const img = frame.querySelector('img');
  reset(img);

  frame.addEventListener('wheel', (event) => {
    event.preventDefault();
    const state = zoomState.get(img);
    const scale = Math.min(MAX_SCALE, Math.max(1, state.scale * (event.deltaY < 0 ? STEP : 1 / STEP)));
    const rect = frame.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    // Keep the point under the pointer fixed, and keep the image covering the frame.
    const ratio = scale / state.scale;
    const clamp = (value, size) => Math.min(0, Math.max(size * (1 - scale), value));
    const next = {
      scale,
      x: clamp(px - (px - state.x) * ratio, rect.width),
      y: clamp(py - (py - state.y) * ratio, rect.height),
    };
    zoomState.set(img, next);
    apply(img, next);
  }, { passive: false });
}

// Zoom resets when a slide is left or the product modal closes.
for (const carousel of document.querySelectorAll('.ws-product__carousel')) {
  UIkit.util.on(carousel, 'itemhidden', (event) => {
    const img = event.target.querySelector?.('.ws-product__zoom img');
    if (img) reset(img);
  });
}
for (const modal of document.querySelectorAll('.ws-product-modal')) {
  UIkit.util.on(modal, 'hidden', (event) => {
    if (event.target === modal) modal.querySelectorAll('.ws-product__zoom img').forEach(reset);
  });
}

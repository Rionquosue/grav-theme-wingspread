import PhotoSwipeLightbox from './libs/photoswipe/photoswipe-lightbox.esm.min.js';
import PhotoSwipeDynamicCaption from './libs/photoswipe/photoswipe-dynamic-caption-plugin.esm.min.js';
import PhotoSwipeVideoPlugin from './libs/photoswipe/photoswipe-video-plugin.esm.min.js';
import { attachHls, detachHls, isHls } from './hls-video.js';

// Same width as UIkit's @m breakpoint, where the navigation bar collapses.
const MOBILE_BREAKPOINT = 960;
const ZOOM_DURATION = 333;

const isZoomedIn = (slide) => slide && slide.currZoomLevel > slide.zoomLevels.initial + 0.001;

// The plugin fades the caption out whenever the image is zoomed. Instead, minimize it
// (to the right on desktop, to one line at the bottom on mobile); the caption button
// in the toolbar brings it back while zoomed.
class WingspreadCaption extends PhotoSwipeDynamicCaption {
  hideCaption(slide) {
    const caption = slide.dynamicCaption?.element;
    if (caption && !slide.dynamicCaption.minimized) {
      slide.dynamicCaption.minimized = true;
      caption.classList.add('ws-caption--minimized');
      caption.classList.remove('ws-caption--peek');
      this.pswp.dispatch('wsCaptionState');
    }
  }

  showCaption(slide) {
    const caption = slide.dynamicCaption?.element;
    if (caption && slide.dynamicCaption.minimized) {
      slide.dynamicCaption.minimized = false;
      caption.classList.remove('ws-caption--minimized', 'ws-caption--peek');
      this.pswp.dispatch('wsCaptionState');
    }
  }
}

const CAPTION_ICON = {
  isCustomSVG: true,
  inner: '<path id="pswp__icn-caption" fill-rule="evenodd" d="M6 8h20v16H6zm2 2v12h16V10zm2 2h12v2H10zm0 4h8v2h-8z"/>',
  outlineID: 'pswp__icn-caption',
};

// Zoomed in: the click zooms back out. Otherwise the usual action applies.
const zoomOutFirst = (lightbox, fallback) => (point) => {
  const { pswp } = lightbox;
  const slide = pswp.currSlide;
  if (isZoomedIn(slide)) {
    slide.zoomTo(slide.zoomLevels.initial, point, ZOOM_DURATION);
  } else if (fallback === 'zoom-or-close' && slide?.isZoomable()) {
    slide.toggleZoom(point);
  } else {
    pswp.close();
  }
};

// Sub-category rows: a row shows while its category, or one below it, is selected, and the buttons
// of the categories above the selection stay highlighted.
const updateSubcategories = (filter) => {
  const paths = [...filter.querySelectorAll('[data-path].uk-active')].map((el) => el.dataset.path);
  // With one category there is no category row to select; that category counts as selected.
  const active = paths.reduce((a, b) => (b.length > a.length ? b : a), '') || filter.dataset.root || '';
  const within = (path) => active === path || active.startsWith(`${path}/`);
  for (const row of filter.querySelectorAll('.ws-gallery-subnav')) {
    row.hidden = !within(row.dataset.parent);
  }
  for (const el of filter.querySelectorAll('[data-path]')) {
    const path = el.dataset.path;
    // The selected filter is announced as current; the links also work as plain links without JS.
    el.querySelector(':scope > a')?.toggleAttribute('aria-current', el.classList.contains('uk-active'));
    el.classList.toggle('ws-gallery-filter__trail', path !== '' && !el.hasAttribute('data-all') && path !== active && within(path) && !el.classList.contains('uk-active'));
  }
};

let lightbox = null;

const initGallery = () => {
  lightbox?.destroy();
  lightbox = null;

  const gallery = document.querySelector('.ws-gallery');
  if (!gallery) return;

  // Items hidden by the category filter are left out of the lightbox.
  const filter = gallery.closest('[uk-filter]');
  if (filter) {
    // The filter buttons are links to their category pages for when JavaScript doesn't run; here
    // UIkit filters in place instead, so the link isn't followed (UIkit only cancels empty links).
    // Listening once per filter element: it is replaced when navigate.js swaps the page.
    if (!filter.dataset.wsLinksHandled) {
      filter.dataset.wsLinksHandled = '';
      filter.addEventListener('click', (event) => {
        if (event.target instanceof Element && event.target.closest('[uk-filter-control] > a')) event.preventDefault();
      });
    }
    // UIkit sets the buttons' active state right after beforeFilter.
    UIkit.util.on(filter, 'beforeFilter', () => queueMicrotask(() => updateSubcategories(filter)));
    updateSubcategories(filter);
    UIkit.util.on(filter, 'afterFilter', () => {
      for (const cell of gallery.querySelectorAll('.ws-gallery__cell')) {
        cell.toggleAttribute('data-filtered-out', cell.style.display === 'none');
      }
    });
  }

  lightbox = new PhotoSwipeLightbox({
    gallery,
    children: '.ws-gallery__cell:not([data-filtered-out]) > a',
    pswpModule: () => import('./libs/photoswipe/photoswipe.esm.min.js'),
    wheelToZoom: true,
  });
  lightbox.options.imageClickAction = zoomOutFirst(lightbox, 'zoom-or-close');
  lightbox.options.bgClickAction = zoomOutFirst(lightbox, 'close');

  // Video items have no thumbnail image; without this the plugin requests a poster from "undefined".
  lightbox.addFilter('itemData', (itemData) => {
    if (itemData.type === 'video') {
      itemData.msrc ??= '';
    }
    return itemData;
  });

  lightbox.on('uiRegister', () => {
    lightbox.pswp.ui.registerElement({
      name: 'caption-toggle',
      title: 'Caption',
      ariaLabel: 'Show caption',
      order: 9,   // just before the zoom button
      isButton: true,
      html: CAPTION_ICON,
      onInit: (button, pswp) => {
        const update = () => {
          const slide = pswp.currSlide;
          const caption = slide?.dynamicCaption;
          const visible = Boolean(caption?.element && caption.minimized && isZoomedIn(slide));
          button.classList.toggle('ws-caption-toggle--visible', visible);
          button.setAttribute('aria-pressed', String(Boolean(caption?.element?.classList.contains('ws-caption--peek'))));
        };
        pswp.on('wsCaptionState', update);
        pswp.on('change', update);
        pswp.on('zoomPanUpdate', update);
      },
      onClick: (event, button, pswp) => {
        pswp.currSlide?.dynamicCaption?.element?.classList.toggle('ws-caption--peek');
        pswp.dispatch('wsCaptionState');
      },
    });
  });

  new PhotoSwipeVideoPlugin(lightbox, {});
  // The video plugin makes the lightbox's <video> with the item's src; an HLS one is then played through
  // hls.js where the browser can't play it natively (see hls-video.js).
  lightbox.on('contentLoad', ({ content }) => {
    if (content.data.type === 'video' && content.element && isHls(content.data.videoSrc)) {
      attachHls(content.element, content.data.videoSrc);
    }
  });
  lightbox.on('contentDestroy', ({ content }) => {
    if (content.data.type === 'video' && content.element) detachHls(content.element);
  });
  new WingspreadCaption(lightbox, {
    type: 'aside',
    mobileLayoutBreakpoint: MOBILE_BREAKPOINT,
  });

  lightbox.init();
};

initGallery();
document.addEventListener('afterdark:change', initGallery);
document.addEventListener('wingspread:navigate', initGallery);

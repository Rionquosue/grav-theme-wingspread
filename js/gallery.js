import PhotoSwipeLightbox from './libs/photoswipe/photoswipe-lightbox.esm.min.js';
import PhotoSwipeDynamicCaption from './libs/photoswipe/photoswipe-dynamic-caption-plugin.esm.min.js';
import PhotoSwipeVideoPlugin from './libs/photoswipe/photoswipe-video-plugin.esm.min.js';

// Same width as UIkit's @m breakpoint, where the navigation bar collapses.
const MOBILE_BREAKPOINT = 960;

// The plugin fades the caption out whenever the image is zoomed. Keep it on the
// right on desktop, and only minimize it at the bottom on mobile.
class WingspreadCaption extends PhotoSwipeDynamicCaption {
  hideCaption(slide) {
    if (slide.dynamicCaption?.type === 'mobile') {
      slide.dynamicCaption.element?.classList.add('ws-caption--minimized');
    }
  }

  showCaption(slide) {
    slide.dynamicCaption?.element?.classList.remove('ws-caption--minimized');
  }
}

const gallery = document.querySelector('.ws-gallery');

if (gallery) {
  // Items hidden by the category filter are left out of the lightbox.
  const filter = gallery.closest('[uk-filter]');
  if (filter) {
    UIkit.util.on(filter, 'afterFilter', () => {
      for (const cell of gallery.querySelectorAll('.ws-gallery__cell')) {
        cell.toggleAttribute('data-filtered-out', cell.style.display === 'none');
      }
    });
  }

  const lightbox = new PhotoSwipeLightbox({
    gallery,
    children: '.ws-gallery__cell:not([data-filtered-out]) > a',
    pswpModule: () => import('./libs/photoswipe/photoswipe.esm.min.js'),
    wheelToZoom: true,
  });

  // Video items have no thumbnail image; without this the plugin requests a poster from "undefined".
  lightbox.addFilter('itemData', (itemData) => {
    if (itemData.type === 'video') {
      itemData.msrc ??= '';
    }
    return itemData;
  });

  new PhotoSwipeVideoPlugin(lightbox, {});
  new WingspreadCaption(lightbox, {
    type: 'aside',
    mobileLayoutBreakpoint: MOBILE_BREAKPOINT,
  });

  lightbox.init();
}

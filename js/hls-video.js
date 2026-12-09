// HLS videos (.m3u8 playlists). Twig writes an HLS video as a typed <source>
// (partials/video.html.twig): without JavaScript, browsers with native HLS (Safari, iOS, recent Chrome)
// play it, and the others skip it without fetching it, showing an empty player rather than an error.
// With JavaScript, an HLS video in a browser without native HLS is played by hls.js, which every page
// preloads (partials/base.html.twig). Other videos are left to the browser.
const HLS = /\.m3u8(?:$|[?#])/i;
const HLS_TYPE = 'application/vnd.apple.mpegurl';
const players = new Map(); // video element -> its hls.js player (null while hls.js loads)
const scanned = new WeakSet(); // videos found in the page by scan(), stopped once they leave it
const native = new WeakMap(); // video element -> its own src and <source> children, put back on failure
let library = null;

const loadHls = () => (library ??= import('./libs/hls/hls.min.mjs').then((module) => module.default));

export const isHls = (src) => HLS.test(src || '');

// The video's HLS address: its src, or its HLS <source>.
const hlsSource = (video) => {
  const src = video.getAttribute('src');
  if (isHls(src)) return src;
  const source = [...video.querySelectorAll('source[src]')].find((s) => s.type === HLS_TYPE || isHls(s.getAttribute('src')));
  return source?.getAttribute('src') ?? null;
};

// Takes the video's own sources off, so the browser doesn't try (and fail) to play them itself.
const stripNative = (video) => {
  native.set(video, { src: video.getAttribute('src'), sources: [...video.querySelectorAll('source')] });
  video.removeAttribute('src');
  for (const source of native.get(video).sources) source.remove();
};

// Puts the video's own sources back, for the browser to play what it can.
const restoreNative = (video) => {
  const saved = native.get(video);
  if (!saved) return;
  native.delete(video);
  if (saved.src !== null) video.setAttribute('src', saved.src);
  video.append(...saved.sources);
  video.load();
};

// Plays the video's HLS source through hls.js where the browser can't play it natively.
export const attachHls = async (video, src = hlsSource(video)) => {
  if (!isHls(src) || players.has(video) || video.canPlayType(HLS_TYPE)) return;
  players.set(video, null);
  // Straight away, before hls.js loads: a lightbox video was just given its src.
  stripNative(video);
  const Hls = await loadHls().catch(() => null);
  if (players.get(video) !== null) return; // stopped while hls.js loaded
  // Without hls.js or Media Source Extensions, the browser gets its own sources back.
  if (!Hls?.isSupported() || (scanned.has(video) && !video.isConnected)) {
    players.delete(video);
    restoreNative(video);
    return;
  }

  const [url, fragment = ''] = src.split('#');
  const start = /(?:^|&)t=([\d.]+)/.exec(fragment)?.[1];
  // A muted video without controls is a preview (a thumbnail): it needs only its first frame.
  const preview = video.muted && !video.controls;
  const hls = new Hls({
    startPosition: start ? Number(start) : -1,
    ...(preview ? { maxBufferLength: 2, maxMaxBufferLength: 2 } : {}),
  });
  players.set(video, hls);
  hls.on(Hls.Events.ERROR, (event, data) => {
    if (!data.fatal) return;
    // A stream hls.js can't play: hand it back to the browser's own player.
    detachHls(video);
    restoreNative(video);
  });
  hls.loadSource(new URL(url, document.baseURI).href);
  hls.attachMedia(video);
};

// Stops a video's hls.js player, if it has one.
export const detachHls = (video) => {
  players.get(video)?.destroy();
  players.delete(video);
};

// Every HLS video on the page; players of videos no longer on it are stopped.
const scan = () => {
  for (const video of [...players.keys()]) {
    if (scanned.has(video) && !video.isConnected) detachHls(video);
  }
  for (const video of document.querySelectorAll('video')) {
    scanned.add(video);
    attachHls(video);
  }
};

scan();
// In-page navigation and the After Dark switch swap the page's content.
document.addEventListener('wingspread:navigate', scan);
document.addEventListener('afterdark:change', scan);

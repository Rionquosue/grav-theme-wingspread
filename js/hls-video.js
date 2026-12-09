// HLS videos (.m3u8 playlists). Each <video> keeps its own src, so without JavaScript the browser plays
// what it can natively (Safari and iOS play HLS; MP4 plays everywhere). With JavaScript, an HLS video in
// a browser without native HLS is played by hls.js, loaded only when a page has one. Other videos are
// left to the browser.
const HLS = /\.m3u8(?:$|[?#])/i;
const players = new Map(); // video element -> its hls.js player (null while hls.js loads)
const scanned = new WeakSet(); // videos found in the page by scan(), stopped once they leave it
let library = null;

const loadHls = () => (library ??= import('./libs/hls/hls.min.mjs').then((module) => module.default));

export const isHls = (src) => HLS.test(src || '');

// Plays the video's HLS source through hls.js where the browser can't play it natively.
export const attachHls = async (video, src = video.getAttribute('src')) => {
  if (!isHls(src) || players.has(video) || video.canPlayType('application/vnd.apple.mpegurl')) return;
  players.set(video, null);
  const Hls = await loadHls().catch(() => null);
  // Without hls.js or Media Source Extensions, the native src stays and the browser shows what it can.
  // (A video the lightbox makes isn't in the page yet; one scan() found may have left it meanwhile.)
  if (!Hls?.isSupported() || (scanned.has(video) && !video.isConnected) || players.get(video) !== null) {
    if (players.get(video) === null) players.delete(video);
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
    video.src = src;
  });
  video.removeAttribute('src');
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
  for (const video of document.querySelectorAll('video[src]')) {
    scanned.add(video);
    attachHls(video);
  }
};

scan();
// In-page navigation and the After Dark switch swap the page's content.
document.addEventListener('wingspread:navigate', scan);
document.addEventListener('afterdark:change', scan);

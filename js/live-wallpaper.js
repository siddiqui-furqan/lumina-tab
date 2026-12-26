// Live Wallpaper helpers for Lumina Tab.
// Pure validation, classification, and CSP sandboxing live here so they are testable in Node
// and shared cleanly between upload UI, renderer, and backup/restore.

export const LIVE_LIMITS = {
  photoMaxBytes: 30 * 1024 * 1024,      // 30 MB
  animatedMaxBytes: 50 * 1024 * 1024,   // 50 MB
  videoMaxBytes: 120 * 1024 * 1024,     // 120 MB
  htmlMaxBytes: 2 * 1024 * 1024,        // 2 MB
};

export const SUPPORTED_PHOTO_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
export const SUPPORTED_ANIMATED_MIMES = new Set(['image/gif']);
export const SUPPORTED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);
export const SUPPORTED_HTML_MIMES = new Set(['text/html']);

export const WALLPAPER_FILE_ACCEPT = [
  'image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif',
  'video/mp4', 'video/webm',
  'text/html', '.html', '.htm',
].join(',');

/** Inspect raw bytes of a WebP file to detect whether it contains animation chunks (ANIM/ANMF or VP8X flag). */
export function isAnimatedWebpBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 30) return false;
  // RIFF....WEBP
  const isRiff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const isWebp = bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (!isRiff || !isWebp) return false;
  // Check VP8X animation bit (0x02 at byte 20)
  if (bytes[12] === 0x56 && bytes[13] === 0x50 && bytes[14] === 0x38 && bytes[15] === 0x58) {
    if ((bytes[20] & 0x02) !== 0) return true;
  }
  // Scan first 64KB for ANIM chunk marker
  const lim = Math.min(bytes.length - 4, 65536);
  for (let i = 12; i < lim; i++) {
    if (bytes[i] === 0x41 && bytes[i + 1] === 0x4e && bytes[i + 2] === 0x49 && bytes[i + 3] === 0x4d) return true;
  }
  return false;
}

export function inferMimeFromName(name = '') {
  const ext = String(name).toLowerCase().split('.').pop();
  const map = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    html: 'text/html',
    htm: 'text/html',
  };
  return map[ext] || '';
}

export function classifyWallpaperMime(mime, { isAnimatedWebp = false } = {}) {
  const m = String(mime || '').toLowerCase();
  if (SUPPORTED_VIDEO_MIMES.has(m)) return 'video';
  if (SUPPORTED_HTML_MIMES.has(m)) return 'html';
  if (SUPPORTED_ANIMATED_MIMES.has(m)) return 'animated';
  if (m === 'image/webp' && isAnimatedWebp) return 'animated';
  if (SUPPORTED_PHOTO_MIMES.has(m)) return 'photo';
  return null;
}

export function maxBytesForKind(kind) {
  if (kind === 'video') return LIVE_LIMITS.videoMaxBytes;
  if (kind === 'animated') return LIVE_LIMITS.animatedMaxBytes;
  if (kind === 'html') return LIVE_LIMITS.htmlMaxBytes;
  return LIVE_LIMITS.photoMaxBytes;
}

export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v >= 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(v >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
  if (v >= 1024) return `${Math.round(v / 1024)} KB`;
  return `${v} B`;
}

export function kindLabel(kind) {
  if (kind === 'video') return 'Video';
  if (kind === 'animated') return 'Animated';
  if (kind === 'html') return 'HTML';
  return 'Image';
}

export function isLiveKind(kind) {
  return kind === 'video' || kind === 'animated' || kind === 'html';
}

/**
 * Validate a candidate wallpaper file before importing.
 * Returns { ok: true, kind, mime } or { ok: false, error }.
 */
export async function validateWallpaperFile(file) {
  if (!file || typeof file.size !== 'number') {
    return { ok: false, error: 'Please select a valid file.' };
  }
  const mime = (file.type || inferMimeFromName(file.name) || '').toLowerCase();
  let animatedWebp = false;
  if (mime === 'image/webp' && typeof file.slice === 'function') {
    try {
      const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
      animatedWebp = isAnimatedWebpBytes(head);
    } catch { /* treat as static webp */ }
  }
  const kind = classifyWallpaperMime(mime, { isAnimatedWebp: animatedWebp });
  if (!kind) {
    return {
      ok: false,
      error: 'Unsupported format. Use JPG, PNG, WebP, AVIF, GIF, MP4, WebM, or a self-contained HTML wallpaper.',
    };
  }
  const max = maxBytesForKind(kind);
  if (file.size <= 0) return { ok: false, error: 'This file is empty.' };
  if (file.size > max) {
    return { ok: false, error: `File is too large (${formatBytes(file.size)}). Maximum for ${kindLabel(kind).toLowerCase()} wallpapers is ${formatBytes(max)}.` };
  }
  return { ok: true, kind, mime };
}

/**
 * Wrap an HTML wallpaper's source inside a strict CSP document for a sandboxed iframe
 * (`sandbox="allow-scripts"`, NO `allow-same-origin`).
 * Blocks network fetches, external scripts, frames, forms, and extension API access.
 */
export const HTML_WALLPAPER_CSP = "default-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:;";

export function hasExternalDependencies(htmlSource = '') {
  const src = String(htmlSource || '');
  return /(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i.test(src) || /url\(\s*["']?(?:https?:)?\/\//i.test(src);
}

export function buildSandboxedHtmlDoc(rawHtml = '') {
  const content = String(rawHtml || '').trim();
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${HTML_WALLPAPER_CSP}">`;
  const resetCss = '<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0b1a1d;}</style>';
  // Strip leading HTML comments only when locating <head>/<html> so we never inject CSP inside a comment.
  const uncommented = content.replace(/<!--[\s\S]*?-->/g, (m) => ' '.repeat(m.length));
  const headMatch = /<head(?:\s[^>]*)?>/i.exec(uncommented);
  if (headMatch) {
    const pos = headMatch.index + headMatch[0].length;
    return content.slice(0, pos) + cspMeta + resetCss + content.slice(pos);
  }
  const htmlMatch = /<html(?:\s[^>]*)?>/i.exec(uncommented);
  if (htmlMatch) {
    const pos = htmlMatch.index + htmlMatch[0].length;
    return content.slice(0, pos) + `<head>${cspMeta}${resetCss}</head>` + content.slice(pos);
  }
  return `<!doctype html><html><head><meta charset="utf-8">${cspMeta}${resetCss}</head><body>${content}</body></html>`;
}

/** Build a lightweight static SVG thumbnail placeholder for HTML wallpapers. */
export function makeHtmlWallpaperThumb(title = 'HTML') {
  const safe = String(title || 'HTML').replace(/[<>&"']/g, '').slice(0, 18);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="202" viewBox="0 0 360 202">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#132238"/><stop offset="100%" stop-color="#274060"/></linearGradient></defs>`
    + `<rect width="360" height="202" fill="url(#g)"/>`
    + `<text x="180" y="96" text-anchor="middle" fill="rgba(255,255,255,0.9)" font-family="Inter,system-ui,sans-serif" font-size="22" font-weight="600">&lt;/&gt;</text>`
    + `<text x="180" y="128" text-anchor="middle" fill="rgba(255,255,255,0.68)" font-family="Inter,system-ui,sans-serif" font-size="14">${safe}</text>`
    + `</svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

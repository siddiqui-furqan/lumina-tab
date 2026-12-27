// Icon pipeline.
//
// Order of preference:
//   1. The site's own verified PWA / large site icon (<link rel="manifest">, <link rel="icon"> 96px+).
//   2. Verified official Apple touch icon (<link rel="apple-touch-icon">).
//      Only trusted when the page didn't redirect to another host (e.g. mail.google.com → accounts.google.com).
//   3. The App Store icon (iTunes Search API, free, no key), matched strictly by
//      both verified developer domain (sellerUrl) and exact product identity.
//   4. Brandfetch "icon" (the brand's square social-profile icon), if a client ID
//      is set. Brandfetch only allows hotlinking, so we probe it with a plain <img>
//      and store the URL, never the image bytes.
//   5. The site's favicon (Gmail official favicon for mail.google.com, Google's favicon service, then Chrome's own cache).
//   6. A generated letter tile.
//
// Everything except Brandfetch is cached locally as a PNG.
//
// Anything with transparency, or too small to fill a tile, is placed on an
// opaque rounded-square background so every icon looks like an app icon.

const SIZE = 256;
const hasChrome = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL;

// Bump when the lookup order or matching rules change so older cached icons get re-checked.
export const ICON_PIPELINE = 7;

export const DEFAULT_ICON_FIT = Object.freeze({
  mode: 'contain',   // 'contain' | 'cover'
  autoFit: true,     // detect & trim excess transparent padding automatically
  scale: 100,        // 50–250%
  x: 0,              // -50 to 50 (% offset)
  y: 0,              // -50 to 50 (% offset)
});

export function normalizeIconFit(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const mode = r.mode === 'cover' ? 'cover' : 'contain';
  const clamp = (v, lo, hi, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
  };
  return {
    mode,
    autoFit: r.autoFit !== false,
    scale: Math.round(clamp(r.scale, 50, 250, 100)),
    x: Math.round(clamp(r.x, -50, 50, 0)),
    y: Math.round(clamp(r.y, -50, 50, 0)),
  };
}

/**
 * Pure bounding-box detector for unnecessary transparent padding in an RGBA image buffer.
 * Returns { x, y, w, h, trimRatio, trimmed } where coordinates are in pixels of (width x height).
 */
export function detectContentBoundsFromRgba(data, width, height, alphaThreshold = 16) {
  if (!data || width < 1 || height < 1) {
    return { x: 0, y: 0, w: width || 1, h: height || 1, trimRatio: 0, trimmed: false };
  }
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, w: width, h: height, trimRatio: 0, trimmed: false };
  }
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const fullArea = width * height;
  const trimRatio = Math.max(0, 1 - (w * h) / fullArea);
  return {
    x: minX,
    y: minY,
    w,
    h,
    trimRatio: Math.round(trimRatio * 1000) / 1000,
    trimmed: trimRatio >= 0.08,
  };
}

export const SOURCE_LABEL = {
  brandfetch: 'Brandfetch',
  maskable: 'Site app icon',
  touch: 'Site app icon',
  appstore: 'App Store icon',
  site: 'Site logo',
  favicon: 'Favicon',
  custom: 'Custom',
  letter: 'Letter tile',
};

export function normalizeUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new Error('Enter a link');
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(s);
  // "localhost:3000" or "example.com:8080" is a website with a port, not a scheme.
  const hostPort = scheme && !s.includes('//') && /^\d{1,5}(?:[/?#]|$)/.test(s.slice(scheme[0].length));
  // Anything else with a scheme (javascript:, chrome:, file:, data: ...) is kept as typed and rejected below,
  // never turned into an https:// link.
  if (!scheme || hostPort) s = 'https://' + s;
  let u;
  try { u = new URL(s); } catch { throw new Error('That doesn’t look like a website link'); }
  if (!/^https?:$/.test(u.protocol)) {
    throw new Error(`${u.protocol.replace(/:$/, '')}: links can’t be added. Use a web address starting with http or https`);
  }
  if (!u.hostname || (!u.hostname.includes('.') && u.hostname !== 'localhost')) throw new Error('That doesn’t look like a website');
  return u.href;
}

export function domainOf(url) {
  return new URL(url).hostname.replace(/^www\./, '');
}

export function prettyName(url) {
  const host = domainOf(url).split('.');
  const skip = new Set(['m', 'app', 'web', 'my', 'en', 'in', 'us', 'uk', 'www']);
  let label = host.length > 1 ? host[host.length - 2] : host[0];
  if (['co', 'com', 'org', 'net', 'gov', 'ac'].includes(label) && host.length > 2) label = host[host.length - 3];
  if (host.length > 2 && !skip.has(host[0]) && host[0] !== label && host[0].length > 2) {
    // e.g. mail.google.com -> "Mail"
    label = host[0];
  }
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function brandfetchUrl(pageUrl, clientId) {
  const d = encodeURIComponent(domainOf(pageUrl));
  return `https://cdn.brandfetch.io/domain/${d}/w/256/h/256/fallback/404/type/icon?c=${encodeURIComponent(clientId)}`;
}

/* ---------- network helpers ---------- */

async function fetchT(url, opts = {}, ms = 7000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

function decodeBlob(blob) {
  return new Promise((resolve, reject) => {
    const u = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { img._objectUrl = u; resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(u); reject(new Error('Could not decode image')); };
    img.src = u;
  });
}

const INLINE_EVENT_ATTR_RE = /(?<=^|[\s"'/])on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function parseAttrs(attrText) {
  const attrs = Object.create(null);
  const re = /([a-zA-Z_:][-a-zA-Z0-9_.:]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrText))) {
    const key = m[1].toLowerCase();
    if (/^on[a-z]+$/i.test(key)) continue;
    const raw = m[2] ?? m[3] ?? m[4] ?? '';
    if (!(key in attrs)) attrs[key] = decodeEntities(raw).trim();
  }
  return attrs;
}

/**
 * Extract <meta> site name and <link> icon/manifest entries from remote HTML without
 * constructing a DOM via DOMParser (which inherits extension CSP and flags inline on* attributes).
 */
export function extractHeadMetadata(html) {
  const cleaned = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const metas = Object.create(null);
  const links = [];
  const tagRe = /<(meta|link)\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
  let m;
  while ((m = tagRe.exec(cleaned))) {
    const tag = m[1].toLowerCase();
    const attrs = parseAttrs(m[2]);
    if (tag === 'meta') {
      const k = (attrs.property || attrs.name || '').toLowerCase();
      if (k && attrs.content && !(k in metas)) metas[k] = attrs.content;
    } else if (attrs.rel && attrs.href) {
      links.push(attrs);
    }
  }
  return {
    name: metas['og:site_name'] || metas['application-name'] || metas['apple-mobile-web-app-title'] || '',
    links,
  };
}

/** Strip <script>, <foreignObject>, <iframe> blocks, javascript: URLs, and inline on* event handlers from remote SVGs before decoding via blob:. */
export function sanitizeSvg(svgText) {
  return String(svgText || '')
    .replace(/<(script|foreignObject|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(INLINE_EVENT_ATTR_RE, '')
    .replace(/\b(?:xlink:)?href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}

async function loadImage(url) {
  const r = await fetchT(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const type = (r.headers.get('content-type') || '').toLowerCase();
  if (type.includes('text/html') || type.includes('json')) throw new Error('Not an image');
  let blob;
  if (type.includes('svg') || /\.svg(\?|#|$)/i.test(url)) {
    const clean = sanitizeSvg(await r.text());
    blob = new Blob([clean], { type: 'image/svg+xml' });
  } else {
    blob = await r.blob();
  }
  if (blob.size < 60) throw new Error('Empty image');
  return decodeBlob(blob);
}

function imgSize(img) {
  // SVGs without width/height report 0 — they are vectors, so treat as large.
  return Math.min(img.naturalWidth || 512, img.naturalHeight || 512);
}

/** Probe an image by hotlinking it (used for Brandfetch, which forbids downloading). */
export function probeHotlink(url, min = 64, ms = 6000) {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'strict-origin-when-cross-origin';
    const done = (ok) => { clearTimeout(t); img.onload = img.onerror = null; resolve(ok); };
    const t = setTimeout(() => done(false), ms);
    img.onload = () => done(imgSize(img) >= min);
    img.onerror = () => done(false);
    img.src = url;
  });
}

/* ---------- page scan ---------- */

function parseSizes(s) {
  if (!s) return 0;
  if (/any/i.test(s)) return 512;
  let best = 0;
  for (const m of s.matchAll(/(\d+)\s*x\s*(\d+)/gi)) best = Math.max(best, Math.min(+m[1], +m[2]));
  return best;
}

/** Fetch the page once and collect its name + icon candidates. */
export async function scanPage(pageUrl) {
  const result = { name: '', candidates: [], trusted: true };
  let meta, base;
  try {
    const r = await fetchT(pageUrl, { headers: { Accept: 'text/html' } }, 8000);
    if (!r.ok) return result;
    base = r.url || pageUrl;
    // Landed on a different host (login page, marketing page…)? Its icons and
    // name belong to that page, not to the app the user asked for.
    const bare = (u) => new URL(u).hostname.replace(/^www\./, '');
    if (bare(base) !== bare(pageUrl)) { result.trusted = false; return result; }
    const html = await r.text();
    meta = extractHeadMetadata(html);
  } catch {
    return result;
  }
  const abs = (h) => { try { return new URL(h, base).href; } catch { return null; } };

  result.name = meta.name;

  let manifestUrl = null;
  for (const l of meta.links) {
    const rel = l.rel.toLowerCase();
    const href = abs(l.href);
    if (!href) continue;
    const isSvg = /\.svg(\?|#|$)/i.test(href) || (l.type || '').toLowerCase().includes('svg');
    const size = parseSizes(l.sizes);
    if (rel.includes('apple-touch-icon')) {
      result.candidates.push({ url: href, size: size || 180, kind: 'touch' });
    } else if (rel === 'manifest') {
      manifestUrl = href;
    } else if (/(^|\s)icon(\s|$)/.test(rel) && (size >= 96 || isSvg)) {
      result.candidates.push({ url: href, size: size || 512, kind: 'site' });
    } else if (/(^|\s)icon(\s|$)/.test(rel) && size >= 32) {
      result.candidates.push({ url: href, size, kind: 'site-small' });
    }
  }

  if (manifestUrl) {
    try {
      const r = await fetchT(manifestUrl, {}, 5000);
      if (r.ok) {
        const m = await r.json();
        if (!result.name) result.name = (m.short_name || m.name || '').trim();
        for (const ic of m.icons || []) {
          if (!ic.src) continue;
          const size = parseSizes(ic.sizes);
          if (size && size < 96) continue;
          const purpose = String(ic.purpose || 'any');
          if (/monochrome/.test(purpose) && !/any|maskable/.test(purpose)) continue;
          result.candidates.push({ url: new URL(ic.src, manifestUrl).href, size: size || 192, kind: /maskable/.test(purpose) ? 'maskable' : 'site' });
        }
      }
    } catch { /* ignore broken manifests */ }
  }

  if (result.name.length > 28) result.name = '';
  return result;
}

/* ---------- App Store icons ---------- */

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

function regDomain(host) {
  const p = host.replace(/^www\./, '').split('.');
  const second = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu']);
  if (p.length > 2 && second.has(p[p.length - 2]) && p[p.length - 1].length === 2) return p.slice(-3).join('.');
  return p.slice(-2).join('.');
}

const PRIMARY_SEP_RE = /\s*(?::|[-–—|·]|\s+by\s+)\s*/i;
const PLATFORM_SUFFIX_RE = /\s+(?:mobile|app|web|desktop|cloud)$/i;

/**
 * Score iTunes Search results for a site. Requires BOTH:
 * 1. Verified developer domain match (`sellerUrl` registered domain === site domain).
 * 2. Exact product-identity match (full title, primary title before tagline/`by`,
 *    platform-qualified primary title like "Linear Mobile", or brand-prefixed primary
 *    title like "Google Calendar" for calendar.google.com).
 * Rejects distinct sub-products (e.g. "Notion Calendar" for "Notion", "Claude Duet" for "Claude")
 * even when they share the developer domain.
 */
export function pickAppStoreMatch(results, pageUrl, name) {
  const n = norm(name);
  if (n.length < 2) return null;
  const page = new URL(pageUrl);
  const site = regDomain(page.hostname);
  const brand = norm(site.split('.')[0]);
  let best = null, bestScore = -Infinity;

  for (const it of results || []) {
    const raw = String(it.trackName || '').trim();
    if (!raw) continue;
    let sellerUrl;
    try { sellerUrl = it.sellerUrl ? new URL(it.sellerUrl) : null; } catch { sellerUrl = null; }
    const seller = sellerUrl ? regDomain(sellerUrl.hostname) : '';
    if (!seller || seller !== site) continue;

    const full = norm(raw);
    const primaryRaw = raw.split(PRIMARY_SEP_RE)[0].trim();
    const primary = norm(primaryRaw);
    const platBase = norm(primaryRaw.replace(PLATFORM_SUFFIX_RE, '').trim());

    let tier = 0;
    if (full === n) tier = 4;
    else if (primary === n) tier = 3;
    else if (platBase === n) tier = 2;
    else if (brand && brand !== n && (primary === brand + n || platBase === brand + n)) tier = 1;
    if (!tier) continue;

    const rootBonus = sellerUrl.pathname === '/' || sellerUrl.pathname === '' ? 20 : 0;
    const lenPenalty = Math.min(19, Math.max(0, full.length - n.length));
    const score = tier * 100 + rootBonus - lenPenalty;
    if (score > bestScore) { best = it; bestScore = score; }
  }
  return best ? (best.artworkUrl512 || best.artworkUrl100 || null) : null;
}

/**
 * Find the app's App Store icon by name, verified against the site's developer domain.
 */
export async function appStoreIconUrl(pageUrl, name) {
  const n = norm(name);
  if (n.length < 2) return null;
  const region = (navigator.language || 'en-US').split('-')[1];
  const countries = [...new Set([(region || 'us').toLowerCase(), 'us'])];
  for (const cc of countries) {
    let data;
    try {
      const r = await fetchT(`https://itunes.apple.com/search?term=${encodeURIComponent(name)}&entity=software&limit=15&country=${cc}`, {}, 6000);
      if (!r.ok) continue;
      data = await r.json();
    } catch { continue; }
    const art = pickAppStoreMatch(data.results, pageUrl, name);
    if (art) return art;
  }
  return null;
}

function rankCandidates(cands) {
  const order = { maskable: 0, touch: 1, site: 2, 'site-small': 3 };
  const seen = new Set();
  return cands
    .filter((c) => c.url && !seen.has(c.url) && seen.add(c.url))
    .sort((a, b) => ((order[a.kind] ?? 9) - (order[b.kind] ?? 9)) || (b.size - a.size));
}

/* ---------- rendering ---------- */

function analyse(img) {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  let transparent = 0, r = 0, gr = 0, b = 0, cnt = 0, sat = 0;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 235) transparent++;
    if (a > 128) {
      r += d[i]; gr += d[i + 1]; b += d[i + 2]; cnt++;
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      sat += mx ? (mx - mn) / mx : 0;
    }
  }
  const corner = (x, y) => d[(y * n + x) * 4 + 3];
  const cornersClear = [corner(1, 1), corner(n - 2, 1), corner(1, n - 2), corner(n - 2, n - 2)].filter((a) => a < 200).length;
  cnt = cnt || 1;
  const avg = [r / cnt, gr / cnt, b / cnt];
  const lum = (0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2]) / 255;
  return { transparentRatio: transparent / (n * n), cornersClear, avg, lum, sat: sat / cnt };
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function measureContentBounds(img) {
  const iw = img.naturalWidth || SIZE;
  const ih = img.naturalHeight || SIZE;
  const sampleW = Math.min(128, Math.max(16, iw));
  const sampleH = Math.min(128, Math.max(16, ih));
  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, sampleW, sampleH);
  const d = g.getImageData(0, 0, sampleW, sampleH).data;
  const box = detectContentBoundsFromRgba(d, sampleW, sampleH, 18);
  const sx = iw / sampleW;
  const sy = ih / sampleH;
  // Add a tiny 2% safety margin so crisp rounded outlines and thin strokes are never clipped.
  const padX = box.w * sx * 0.02;
  const padY = box.h * sy * 0.02;
  const x = Math.max(0, box.x * sx - padX);
  const y = Math.max(0, box.y * sy - padY);
  const w = Math.min(iw - x, box.w * sx + padX * 2);
  const h = Math.min(ih - y, box.h * sy + padY * 2);
  return {
    x,
    y,
    w: Math.max(1, w),
    h: Math.max(1, h),
    trimRatio: box.trimRatio,
    trimmed: box.trimmed,
  };
}

function drawTileBackground(g, info) {
  const [r, gg, b] = info.avg;
  let top, bottom;
  if (info.lum > 0.72) {
    top = '#2b2f36'; bottom = '#16181c';             // light logo → dark tile
  } else if (info.sat > 0.35) {
    const tint = (v, k) => Math.round(v + (255 - v) * k);
    top = `rgb(${tint(r, 0.93)},${tint(gg, 0.93)},${tint(b, 0.93)})`;
    bottom = `rgb(${tint(r, 0.86)},${tint(gg, 0.86)},${tint(b, 0.86)})`; // colourful logo → soft tinted white
  } else {
    top = '#ffffff'; bottom = '#eceef1';             // dark/mono logo → white tile
  }
  const grad = g.createLinearGradient(0, 0, 0, SIZE);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
}

/**
 * Turn any image into an opaque square app icon (returned as a PNG data URL).
 * Automatically trims excess transparent padding so logos sit crisply inside the dock tile.
 */
export function renderTile(img, kind = 'site', { keep = false, fit = null } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const info = analyse(img);
  const size = imgSize(img);
  const opaque = info.transparentRatio < 0.02 && info.cornersClear === 0;
  const iw = img.naturalWidth || SIZE;
  const ih = img.naturalHeight || SIZE;

  if (fit) {
    const f = normalizeIconFit(fit);
    const bounds = f.autoFit && !opaque ? measureContentBounds(img) : { x: 0, y: 0, w: iw, h: ih, trimmed: false };
    const sw = bounds.w;
    const sh = bounds.h;
    if (f.mode === 'cover') {
      if (!opaque) drawTileBackground(g, info);
      const base = Math.max(SIZE / sw, SIZE / sh);
      const scale = base * (f.scale / 100);
      const dw = sw * scale;
      const dh = sh * scale;
      const ox = (f.x / 100) * SIZE;
      const oy = (f.y / 100) * SIZE;
      g.drawImage(img, bounds.x, bounds.y, sw, sh, (SIZE - dw) / 2 + ox, (SIZE - dh) / 2 + oy, dw, dh);
    } else {
      if (!opaque) drawTileBackground(g, info);
      else {
        g.fillStyle = `rgb(${Math.round(info.avg[0])},${Math.round(info.avg[1])},${Math.round(info.avg[2])})`;
        g.fillRect(0, 0, SIZE, SIZE);
      }
      const pad = opaque ? 1 : 0.78;
      const base = Math.min((SIZE * pad) / sw, (SIZE * pad) / sh);
      const scale = base * (f.scale / 100);
      const dw = sw * scale;
      const dh = sh * scale;
      const ox = (f.x / 100) * SIZE;
      const oy = (f.y / 100) * SIZE;
      g.drawImage(img, bounds.x, bounds.y, sw, sh, (SIZE - dw) / 2 + ox, (SIZE - dh) / 2 + oy, dw, dh);
    }
    if (!keep && img._objectUrl) URL.revokeObjectURL(img._objectUrl);
    return c.toDataURL('image/png');
  }

  if (opaque && size >= 96 && kind !== 'favicon') {
    // Already a proper app icon: fill the square (cover-crop if not square).
    const s = Math.max(SIZE / iw, SIZE / ih);
    g.drawImage(img, (SIZE - iw * s) / 2, (SIZE - ih * s) / 2, iw * s, ih * s);
  } else {
    drawTileBackground(g, info);
    // Trim excess transparent margin on logos so marks fill their frame cleanly.
    const bounds = measureContentBounds(img);
    const sw = bounds.trimmed ? bounds.w : iw;
    const sh = bounds.trimmed ? bounds.h : ih;
    const sx = bounds.trimmed ? bounds.x : 0;
    const sy = bounds.trimmed ? bounds.y : 0;
    const share = kind === 'favicon' || size < 64 ? (bounds.trimmed ? 0.66 : 0.56) : (bounds.trimmed ? 0.72 : 0.66);
    const s = Math.min((SIZE * share) / sw, (SIZE * share) / sh);
    // Tiny favicons: scale by whole numbers where possible so they stay crisp.
    const scale = size <= 32 ? Math.max(1, Math.floor(s)) : s;
    if (size <= 32) g.imageSmoothingEnabled = scale !== Math.floor(scale);
    g.drawImage(img, sx, sy, sw, sh, (SIZE - sw * scale) / 2, (SIZE - sh * scale) / 2, sw * scale, sh * scale);
  }
  if (!keep && img._objectUrl) URL.revokeObjectURL(img._objectUrl);
  return c.toDataURL('image/png');
}

// The artwork on its own. App Store images come as JPEGs with a white mat around the
// rounded icon, so a near-white colour touching the edge is cleared.
function renderBare(img) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  const size = imgSize(img);
  const w = img.naturalWidth || SIZE, h = img.naturalHeight || SIZE;
  const share = size <= 32 ? 0.8 : 1;
  let s = Math.min((SIZE * share) / w, (SIZE * share) / h);
  if (size <= 32) { g.imageSmoothingEnabled = false; s = Math.max(1, Math.round(s)); }
  g.drawImage(img, (SIZE - w * s) / 2, (SIZE - h * s) / 2, w * s, h * s);
  const image = g.getImageData(0, 0, SIZE, SIZE);
  if (clearWhiteEdge(image)) g.putImageData(image, 0, 0);
  return c.toDataURL('image/png');
}

function clearWhiteEdge(image) {
  const d = image.data, w = image.width, n = w * w;
  const at = (x, y) => (y * w + x) * 4;
  let r = 0, g = 0, b = 0;
  for (const i of [at(1, 1), at(w - 2, 1), at(1, w - 2), at(w - 2, w - 2)]) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  r /= 4; g /= 4; b /= 4;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.9 || (mx ? (mx - mn) / mx : 0) > 0.12) return false;
  const near = (i) => d[i + 3] > 200 && Math.abs(d[i] - r) < 28 && Math.abs(d[i + 1] - g) < 28 && Math.abs(d[i + 2] - b) < 28;
  const seen = new Uint8Array(n);
  const q = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= w) return;
    const p = y * w + x;
    if (seen[p] || !near(p * 4)) return;
    seen[p] = 1;
    d[p * 4 + 3] = 0;
    q.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, w - 1); }
  for (let y = 1; y < w - 1; y++) { push(0, y); push(w - 1, y); }
  for (let k = 0; k < q.length; k++) {
    const p = q[k], x = p % w, y = (p / w) | 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  return true;
}

const LETTER_COLORS = [
  ['#5b8def', '#3a63c7'], ['#ef6b5b', '#c7463a'], ['#3fbf8f', '#2a9670'], ['#b46bef', '#8a46c7'],
  ['#efb15b', '#c78a3a'], ['#4fb3c8', '#2f8ea2'], ['#ef5b9c', '#c73a78'], ['#6b7bef', '#4653c7'],
];

export function letterTile(name) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const label = (name || '?').trim();
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = LETTER_COLORS[h % LETTER_COLORS.length];
  const grad = g.createLinearGradient(0, 0, SIZE, SIZE);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
  g.fillStyle = '#fff';
  g.font = '600 128px Inter, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label.charAt(0).toUpperCase(), SIZE / 2, SIZE / 2 + 6);
  return c.toDataURL('image/png');
}

/* ---------- public API ---------- */

/**
 * Work out the best icon for a site.
 * Returns { kind: 'remote', url, source } for Brandfetch (hotlinked)
 *      or { kind: 'data', dataUrl, source } for anything cached locally.
 */
export async function resolveIcon(pageUrl, { brandfetchId = '', skipBrandfetch = false, page = null, name = '', withBare = false } = {}) {
  // Brandfetch is checked after the App Store and the site's own app icon.
  const brandfetch = brandfetchId && !skipBrandfetch
    ? async () => {
      const url = brandfetchUrl(pageUrl, brandfetchId);
      return (await probeHotlink(url, 64)) ? { kind: 'remote', url, source: 'brandfetch' } : null;
    }
    : null;
  return resolveLocalIcon(pageUrl, { page, name, afterOwnIcon: brandfetch, withBare });
}

export async function resolveLocalIcon(pageUrl, { page = null, name = '', afterOwnIcon = null, withBare = false } = {}) {
  page = page || (await scanPage(pageUrl));
  const domain = domainOf(pageUrl);
  const ranked = page.trusted === false ? [] : rankCandidates(page.candidates || []);

  const tryLoad = async (url, kind, min) => {
    try {
      const img = await loadImage(url);
      if (imgSize(img) < min) { if (img._objectUrl) URL.revokeObjectURL(img._objectUrl); return null; }
      const dataUrl = renderTile(img, kind, { keep: true });
      const bare = withBare ? renderBare(img) : undefined;
      if (img._objectUrl) URL.revokeObjectURL(img._objectUrl);
      return { kind: 'data', dataUrl, source: kind, bare };
    } catch { return null; }
  };

  // 1. Verified official PWA / large site icons.
  for (const c of ranked.filter((x) => x.kind === 'maskable' || x.kind === 'site')) {
    const res = await tryLoad(c.url, c.kind, 96);
    if (res) return res;
  }

  // 2. Verified official Apple touch icons.
  const touchIcons = ranked.filter((c) => c.kind === 'touch');
  if (page.trusted !== false && !touchIcons.length) {
    touchIcons.push({ url: new URL(pageUrl).origin + '/apple-touch-icon.png', kind: 'touch' });
  }
  for (const c of touchIcons) {
    const res = await tryLoad(c.url, c.kind, 96);
    if (res) return res;
  }

  // 3. Verified official App Store icon for the exact product.
  try {
    const appName = name || page.name || (domain === 'mail.google.com' || domain === 'gmail.com' ? 'Gmail' : prettyName(pageUrl));
    const art = await appStoreIconUrl(pageUrl, appName);
    if (art) {
      const res = await tryLoad(art, 'appstore', 96);
      if (res) return res;
    }
  } catch { /* App Store lookup is best-effort */ }

  // 4. Optional Brandfetch (when a client ID is set).
  if (afterOwnIcon) {
    const res = await afterOwnIcon();
    if (res) return res;
  }

  // 5. Verified website favicon (mail.google.com's s2/favicons redirects to accounts.google.com's generic G).
  // Prefer any site-declared 32–95px icon before falling back to Google's favicon proxy.
  for (const c of ranked.filter((x) => x.kind === 'site-small')) {
    const res = await tryLoad(c.url, 'site', 32);
    if (res) return res;
  }
  if (domain === 'mail.google.com' || domain === 'gmail.com') {
    const gmailFav = await tryLoad('https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico', 'favicon', 16);
    if (gmailFav) return gmailFav;
  }
  const fav = await tryLoad(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`, 'favicon', 16);
  if (fav) return fav;
  if (hasChrome) {
    const u = new URL(chrome.runtime.getURL('/_favicon/'));
    u.searchParams.set('pageUrl', pageUrl);
    u.searchParams.set('size', '128');
    const res = await tryLoad(u.href, 'favicon', 1);
    if (res) return res;
  }
  return { kind: 'data', dataUrl: letterTile(name || prettyName(pageUrl)), source: 'letter' };
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('Could not read image'));
    fr.readAsDataURL(blob);
  });
}

function decodeDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image'));
    img.src = dataUrl;
  });
}

/** Re-render a square tile from an untouched original image data URL using non-destructive fit settings. */
export async function renderFittedIcon(originalDataUrl, fit = DEFAULT_ICON_FIT) {
  const img = await decodeDataUrl(originalDataUrl);
  const f = normalizeIconFit(fit);
  const bounds = measureContentBounds(img);
  return {
    dataUrl: renderTile(img, 'custom', { keep: true, fit: f }),
    trimRatio: bounds.trimRatio,
    trimmed: bounds.trimmed,
    fit: f,
  };
}

/** Custom icon from a pasted image link (keeps untouched original for non-destructive refitting). */
export async function iconFromImageUrl(url, fit = DEFAULT_ICON_FIT) {
  const r = await fetchT(normalizeUrl(url));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const type = (r.headers.get('content-type') || '').toLowerCase();
  if (type.includes('text/html') || type.includes('json')) throw new Error('Not an image');
  let blob;
  if (type.includes('svg') || /\.svg(\?|#|$)/i.test(url)) {
    blob = new Blob([sanitizeSvg(await r.text())], { type: 'image/svg+xml' });
  } else {
    blob = await r.blob();
  }
  if (blob.size < 60) throw new Error('Empty image');
  const originalDataUrl = await blobToDataUrl(blob);
  const rendered = await renderFittedIcon(originalDataUrl, fit);
  return { kind: 'data', dataUrl: rendered.dataUrl, originalDataUrl, fit: rendered.fit, trimmed: rendered.trimmed, trimRatio: rendered.trimRatio, source: 'custom' };
}

/** A full-size picture from a link, as a blob (for wallpapers). Same checks as icons. */
export async function imageBlobFromUrl(url) {
  const r = await fetchT(normalizeUrl(url));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const type = (r.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('image/')) throw new Error('That link is not a picture');
  const blob = await r.blob();
  if (blob.size < 1000) throw new Error('That picture is empty');
  return blob;
}

/** Custom icon from an uploaded file (keeps untouched original for non-destructive refitting). */
export async function iconFromFile(file, fit = DEFAULT_ICON_FIT) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Pick an image file');
  let blob = file;
  if (file.type.includes('svg')) {
    blob = new Blob([sanitizeSvg(await file.text())], { type: 'image/svg+xml' });
  }
  const originalDataUrl = await blobToDataUrl(blob);
  const rendered = await renderFittedIcon(originalDataUrl, fit);
  return { kind: 'data', dataUrl: rendered.dataUrl, originalDataUrl, fit: rendered.fit, trimmed: rendered.trimmed, trimRatio: rendered.trimRatio, source: 'custom' };
}

// Region-aware automatic clock color & contrast analysis for Lumina Tab.
// Pure math + lightweight canvas sampling helpers with LRU caching to avoid per-frame analysis.

/** Relative luminance (WCAG 2.1) for sRGB 0–255 channels. */
export function relativeLuminance(r, g, b) {
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two relative luminances (1.0 to 21.0). */
export function contrastRatio(l1, l2) {
  const a = Math.max(l1, l2);
  const b = Math.min(l1, l2);
  return (a + 0.05) / (b + 0.05);
}

/**
 * Compute luminance statistics, chosen foreground polarity ('white' | 'dark'),
 * and recommended contrast treatment ('none' | 'soft' | 'strong') from RGBA pixel data.
 */
export function analyzeRgbaRegion(data) {
  if (!data || data.length < 4) {
    return { meanLum: 0.2, stdDev: 0, tone: 'white', contrast: 12, treatment: 'none' };
  }
  const n = Math.floor(data.length / 4);
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < data.length; i += 4) {
    const l = relativeLuminance(data[i], data[i + 1], data[i + 2]);
    sum += l;
    sumSq += l * l;
  }
  const meanLum = sum / n;
  const variance = Math.max(0, sumSq / n - meanLum * meanLum);
  const stdDev = Math.sqrt(variance);

  // Compare light clock (#eef6f7 -> ~0.91) vs soft charcoal clock (#1a1e21 -> ~0.013)
  const lightLum = 0.91;
  const darkLum = 0.013;
  const cLight = contrastRatio(lightLum, meanLum);
  const cDark = contrastRatio(darkLum, meanLum);

  // Bias very slightly toward white on tied mid-tones so the signature Lumina look holds unless dark is meaningfully clearer.
  const tone = cDark > cLight * 1.18 ? 'dark' : 'white';
  const contrast = tone === 'dark' ? cDark : cLight;

  let treatment = 'none';
  if (contrast < 3.6 || stdDev > 0.22) {
    treatment = 'strong';
  } else if (contrast < 5.5 || stdDev > 0.14) {
    treatment = 'soft';
  }
  return {
    meanLum: Math.round(meanLum * 1000) / 1000,
    stdDev: Math.round(stdDev * 1000) / 1000,
    tone,
    contrast: Math.round(contrast * 100) / 100,
    treatment,
  };
}

/** Map a clock's position/size to a quantized cache key so tiny drag nudges don't thrash. */
export function contrastCacheKey(wallId, { top = 14, left = 0, scale = 100, posX = 50, posY = 42, zoom = 100 } = {}) {
  const q = (v, step) => Math.round((Number(v) || 0) / step) * step;
  return `${wallId}|t${q(top, 4)}|l${q(left, 6)}|s${q(scale, 15)}|px${q(posX, 10)}|py${q(posY, 10)}|z${q(zoom, 20)}`;
}

/**
 * Compute the normalized clock rectangle [x0, y0, x1, y1] (0..1 of viewport)
 * matching CSS layout (`--clock-top`, `--clock-x`, `--clock-scale`).
 */
export function estimateClockBand({ topPct = 14, leftVw = 0, scalePct = 100 } = {}) {
  const scale = Math.max(0.5, Math.min(1.6, (Number(scalePct) || 100) / 100));
  const halfW = Math.min(0.42, 0.19 * scale);
  const cx = 0.5 + (Number(leftVw) || 0) / 100;
  const x0 = Math.max(0, Math.min(0.92, cx - halfW));
  const x1 = Math.max(x0 + 0.08, Math.min(1, cx + halfW));
  const y0 = Math.max(0, Math.min(0.85, (Number(topPct) || 14) / 100));
  const y1 = Math.max(y0 + 0.08, Math.min(0.98, y0 + 0.28 * scale));
  return { x0, y0, x1, y1 };
}

/** Bounded LRU cache for contrast analysis results. */
export class ContrastCache {
  constructor(max = 64) {
    this.max = max;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return null;
    const val = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }
  set(key, val) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, val);
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    return val;
  }
  invalidateWall(wallId) {
    const prefix = `${wallId}|`;
    for (const k of [...this.map.keys()]) {
      if (k.startsWith(prefix)) this.map.delete(k);
    }
  }
  clear() {
    this.map.clear();
  }
}

/**
 * Sample an image or video element drawn with object-fit: cover at (posX%, posY%, zoom)
 * and analyze the region strictly behind the clock plus the bottom Keep Watching band.
 */
export function sampleMediaContrast(mediaEl, {
  posX = 50,
  posY = 42,
  zoom = 100,
  fgEl = null,
  band = { x0: 0.25, y0: 0.10, x1: 0.75, y1: 0.42 },
  viewW = 1440,
  viewH = 900,
} = {}) {
  const iw = mediaEl?.videoWidth || mediaEl?.naturalWidth || 0;
  const ih = mediaEl?.videoHeight || mediaEl?.naturalHeight || 0;
  if (!iw || !ih || !viewW || !viewH) return null;

  const W = 96;
  const H = Math.max(36, Math.round(96 * viewH / viewW));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  const z = Math.max(1, (Number(zoom) || 100) / 100);
  const k = Math.max(W / iw, H / ih) * z;
  const dw = iw * k;
  const dh = ih * k;
  const fx = (Number(posX) || 50) / 100;
  const fy = (Number(posY) || 42) / 100;
  const dx = (W - dw) * fx;
  const dy = (H - dh) * fy;

  g.drawImage(mediaEl, dx, dy, dw, dh);
  if (fgEl && fgEl.naturalWidth > 0 && !fgEl.classList.contains('none')) {
    g.drawImage(fgEl, dx, dy, dw, dh);
  }

  const readBand = ({ x0, y0, x1, y1 }) => {
    const px = Math.max(0, Math.min(W - 1, Math.round(W * x0)));
    const py = Math.max(0, Math.min(H - 1, Math.round(H * y0)));
    const pw = Math.max(1, Math.min(W - px, Math.round(W * (x1 - x0))));
    const ph = Math.max(1, Math.min(H - py, Math.round(H * (y1 - y0))));
    return g.getImageData(px, py, pw, ph).data;
  };

  const clock = analyzeRgbaRegion(readBand(band));
  const bottom = analyzeRgbaRegion(readBand({ x0: 0.2, y0: 0.62, x1: 0.8, y1: 0.86 }));
  return { clock, bottom, lightBottom: bottom.meanLum > 0.64 };
}

/* ---------- Adaptive Wallpaper-Aware Clock Colour (iPhone Lock Screen–inspired) ---------- */

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360;
  const k = (n) => (n + hn / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/**
 * Derive a harmonious, readable multi-stop adaptive clock color theme from a wallpaper's
 * extracted palette and the measured luminance behind the clock.
 * Guarantees strong contrast rather than plain black/white switching.
 */
export function deriveAdaptiveClockColor(palette = [], clockStats = null) {
  const meanLum = Number.isFinite(clockStats?.meanLum) ? clockStats.meanLum : 0.25;
  const stdDev = Number.isFinite(clockStats?.stdDev) ? clockStats.stdDev : 0.1;
  const wantDark = clockStats?.tone === 'dark';

  // Pick the most chromatic, visually harmonious palette color (skip muddy greys).
  let chosenHsl = null;
  let bestScore = -1;
  for (const hex of Array.isArray(palette) ? palette : []) {
    const rgb = hexToRgb(hex);
    if (!rgb) continue;
    const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    // Favor moderate-to-high saturation so adaptive tint feels intentional, not washed out.
    const score = s * 1.4 + (1 - Math.abs(l - 0.55)) * 0.4;
    if (score > bestScore) { bestScore = score; chosenHsl = [h, s, l]; }
  }

  // Fallback to crisp cool-ice / deep-slate neutral tint if wallpaper is purely monochrome.
  const [hue, rawSat] = chosenHsl || [200, 0.18];
  const sat = rawSat < 0.08 ? 0.1 : Math.max(0.28, Math.min(0.68, rawSat * 1.05));

  // Tune lightness dynamically until contrast ratio meets target against actual clock region luminance.
  const makeRgb = (h, s, l) => hslToRgb(h, s, l);
  let targetL = wantDark ? 0.24 : 0.87;
  const step = wantDark ? -0.025 : 0.02;
  let rgb = makeRgb(hue, sat, targetL);
  let ratio = contrastRatio(relativeLuminance(...rgb), meanLum);
  for (let i = 0; i < 8 && ratio < 4.5; i++) {
    targetL = Math.max(0.08, Math.min(0.96, targetL + step));
    rgb = makeRgb(hue, sat * (i > 4 ? 0.65 : 1), targetL);
    ratio = contrastRatio(relativeLuminance(...rgb), meanLum);
  }

  // Subtle analogous gradient stops (+14° hue shift for depth and warmth like iPhone Lock Screen).
  const topL = wantDark ? Math.max(0.08, targetL - 0.06) : Math.min(0.97, targetL + 0.08);
  const botL = wantDark ? Math.min(0.36, targetL + 0.09) : Math.max(0.66, targetL - 0.11);
  const topHex = rgbToHex(...makeRgb(hue - 8, sat * 0.72, topL));
  const midHex = rgbToHex(...rgb);
  const botHex = rgbToHex(...makeRgb(hue + 14, Math.min(0.75, sat * 1.08), botL));
  const glowHex = rgbToHex(...makeRgb(hue, Math.min(0.85, sat * 1.15), wantDark ? 0.88 : 0.62));
  const dateHex = rgbToHex(...makeRgb(hue, sat * 0.45, wantDark ? 0.14 : 0.94));

  const treatment = ratio < 3.8 || stdDev > 0.22
    ? 'strong'
    : (ratio < 5.6 || stdDev > 0.13 ? 'soft' : 'none');

  return {
    color: midHex,
    topColor: topHex,
    midColor: midHex,
    bottomColor: botHex,
    glowColor: glowHex,
    dateColor: dateHex,
    polarity: wantDark ? 'dark' : 'light',
    contrast: Math.round(ratio * 100) / 100,
    treatment,
    monochrome: rawSat < 0.08,
  };
}

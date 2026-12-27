import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BUILTINS,
  buildCapabilities,
  buildCustomWallpaperMeta,
  getWallpaperMeta,
  resolveEffectiveClockStyle,
  effectiveWallpaperPreset,
} from '../js/wallpaper-catalog.js';
import {
  relativeLuminance,
  contrastRatio,
  analyzeRgbaRegion,
  contrastCacheKey,
  estimateClockBand,
  deriveAdaptiveClockColor,
  ContrastCache,
} from '../js/clock-contrast.js';
import {
  DEFAULT_ICON_FIT,
  normalizeIconFit,
  detectContentBoundsFromRgba,
} from '../js/icons.js';
import {
  BUILTIN_PRESETS,
  describePreset,
  snapshotWidgets,
  restoreWidgetsSnapshot,
  applyPreset,
} from '../js/presets.js';
import { createBackupArchive, parseBackupFile } from '../js/backup.js';

function makeMemStore(initial = {}) {
  const data = { ...initial };
  return {
    data,
    async get(keys) {
      const out = {};
      for (const k of [].concat(keys)) if (k in data) out[k] = structuredClone(data[k]);
      return out;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) data[k] = structuredClone(v);
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k];
    },
    async getAll() {
      return structuredClone(data);
    },
  };
}

test('all built-in wallpapers have honest capabilities, reviewed presets, and valid disk assets', () => {
  const entries = Object.values(BUILTINS);
  assert.ok(entries.length >= 38, `Expected at least 38 built-ins, found ${entries.length}`);

  for (const w of entries) {
    assert.ok(w.id && w.name, `Missing id/name for ${w.id}`);
    assert.ok(fs.existsSync(w.bg), `Missing bg asset: ${w.bg}`);
    assert.ok(fs.existsSync(w.thumb), `Missing thumb asset: ${w.thumb}`);
    if (w.fg) assert.ok(fs.existsSync(w.fg), `Missing fg asset: ${w.fg}`);

    // Never claim depth for video/animated/html or images lacking fg/mask
    if (w.kind !== 'photo' || (!w.fg && !w.mask)) {
      assert.equal(w.capabilities.hasDepth, false, `${w.id} must not claim depth`);
      assert.ok(!w.capabilities.supportedClockStyles.includes('depth'), `${w.id} must not list depth style`);
      assert.ok(w.capabilities.depthReason.length > 10, `${w.id} must explain why depth is unavailable`);
      assert.equal(w.preset.clockStyle, 'normal', `${w.id} preset must default to normal`);
    } else {
      assert.equal(w.capabilities.hasDepth, true, `${w.id} should declare depth`);
      assert.ok(w.capabilities.supportedClockStyles.includes('depth'));
      assert.ok(w.capabilities.supportedDepthControls.includes('strength'));
    }

    assert.ok(w.preset.clockTop >= 2 && w.preset.clockTop <= 40, `${w.id} clockTop out of range`);
    assert.ok(['auto', 'none', 'soft', 'strong'].includes(w.preset.clockTreatment));
  }
});

test('resolveEffectiveClockStyle and effectiveWallpaperPreset handle fallback and overrides safely', () => {
  const depthMeta = getWallpaperMeta('lumina-alpine-night');
  assert.equal(resolveEffectiveClockStyle('depth', depthMeta).style, 'depth');
  assert.equal(resolveEffectiveClockStyle('normal', depthMeta).style, 'normal');
  assert.equal(resolveEffectiveClockStyle('auto', depthMeta).style, 'depth');

  const videoMeta = getWallpaperMeta('gaming-crown-shadow');
  const fallback = resolveEffectiveClockStyle('depth', videoMeta);
  assert.equal(fallback.style, 'normal');
  assert.equal(fallback.fallback, true);

  const customNoDepth = buildCustomWallpaperMeta({ id: 'wp_1', name: 'Plain', kind: 'photo', fg: null });
  assert.equal(customNoDepth.capabilities.hasDepth, false);
  const patched = effectiveWallpaperPreset(customNoDepth, { clockStyle: 'depth', clockScale: 120 });
  assert.equal(patched.clockStyle, 'normal');
  assert.equal(patched.clockScale, 120);

  const animCaps = buildCapabilities({ kind: 'animated', hasDepth: true });
  assert.equal(animCaps.hasDepth, false);
});

test('clock-contrast selects readable tones, treatments, and caches bounded regions', () => {
  assert.ok(relativeLuminance(255, 255, 255) > 0.99);
  assert.ok(relativeLuminance(0, 0, 0) < 0.001);
  assert.ok(contrastRatio(1, 0) === 21);

  // Bright sky RGBA -> dark tone
  const bright = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < bright.length; i += 4) { bright[i] = 235; bright[i + 1] = 240; bright[i + 2] = 245; bright[i + 3] = 255; }
  const bRes = analyzeRgbaRegion(bright);
  assert.equal(bRes.tone, 'dark');
  assert.ok(bRes.contrast > 10);

  // Dark night RGBA -> white tone
  const dark = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < dark.length; i += 4) { dark[i] = 18; dark[i + 1] = 24; dark[i + 2] = 36; dark[i + 3] = 255; }
  const dRes = analyzeRgbaRegion(dark);
  assert.equal(dRes.tone, 'white');
  assert.ok(dRes.contrast > 10);

  // High-variance busy image -> strong treatment
  const busy = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < 16; i++) {
    const v = i % 2 === 0 ? 10 : 245;
    busy[i * 4] = busy[i * 4 + 1] = busy[i * 4 + 2] = v;
    busy[i * 4 + 3] = 255;
  }
  assert.equal(analyzeRgbaRegion(busy).treatment, 'strong');

  // Cache key quantization & LRU eviction
  const k1 = contrastCacheKey('lumina-cerro', { top: 14, left: 0, scale: 100 });
  const k2 = contrastCacheKey('lumina-cerro', { top: 14.5, left: 1, scale: 102 });
  assert.equal(k1, k2);
  const k3 = contrastCacheKey('lumina-cerro', { top: 32, left: 18, scale: 140 });
  assert.notEqual(k1, k3);

  const cache = new ContrastCache(2);
  cache.set('a|t1', { v: 1 });
  cache.set('b|t1', { v: 2 });
  cache.set('c|t1', { v: 3 });
  assert.equal(cache.get('a|t1'), null);
  assert.deepEqual(cache.get('c|t1'), { v: 3 });
  cache.invalidateWall('c');
  assert.equal(cache.get('c|t1'), null);

  const band = estimateClockBand({ topPct: 20, leftVw: 10, scalePct: 110 });
  assert.ok(band.x0 < band.x1 && band.y0 < band.y1);
  assert.ok(band.x0 >= 0 && band.x1 <= 1 && band.y0 >= 0 && band.y1 <= 1);
});

test('icon fitting detects transparent padding and normalizes transforms non-destructively', () => {
  // 10x10 transparent canvas with a 4x4 opaque center square (x=3..6, y=3..6)
  const w = 10, h = 10;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 3; y <= 6; y++) {
    for (let x = 3; x <= 6; x++) {
      const i = (y * w + x) * 4;
      rgba[i] = 255; rgba[i + 1] = 0; rgba[i + 2] = 0; rgba[i + 3] = 255;
    }
  }
  const box = detectContentBoundsFromRgba(rgba, w, h);
  assert.equal(box.x, 3);
  assert.equal(box.y, 3);
  assert.equal(box.w, 4);
  assert.equal(box.h, 4);
  assert.equal(box.trimmed, true);
  assert.ok(box.trimRatio > 0.8);

  const norm = normalizeIconFit({ mode: 'cover', autoFit: false, scale: 999, x: -99, y: 20 });
  assert.deepEqual(norm, { mode: 'cover', autoFit: false, scale: 250, x: -50, y: 20 });
  assert.deepEqual(normalizeIconFit(null), { ...DEFAULT_ICON_FIT });
});

test('widget preset preview, additive apply, replace, undo snapshot, and profile isolation work safely', () => {
  const widgetTypes = {
    todo: { name: 'To-do', size: '2x2', sizes: ['2x2', '2x4', '4x2'], create: () => ({ items: [] }) },
    notes: { name: 'Notes', size: '2x2', sizes: ['2x2', '4x2'], create: () => ({ text: '' }) },
    capture: { name: 'Sticky note', size: '2x2', sizes: ['2x2'], create: () => ({ text: '' }) },
  };
  const preset = BUILTIN_PRESETS.find((p) => p.id === 'builtin:minimal');
  const desc = describePreset(preset, widgetTypes);
  assert.equal(desc.total, 2);
  assert.deepEqual(desc.supported.map((w) => w.type), ['capture', 'todo']);

  const profileA = {
    id: 'regular',
    widgets: [{ id: 'keep_1', type: 'notes', size: '2x2', dock: 'free', gx: 0, gy: 0, data: { text: 'My secret note' } }],
  };
  const profileB = {
    id: 'work',
    widgets: [{ id: 'work_1', type: 'todo', size: '2x2', dock: 'free', gx: 0, gy: 0, data: { items: ['Ship'] } }],
  };
  const settingsA = { widgetsShown: true };

  // Snapshot before additive apply
  const snap = snapshotWidgets(profileA, settingsA, 'regular');
  const addedRes = applyPreset(preset, {
    setupObj: profileA,
    settingsObj: settingsA,
    widgetTypes,
    gridMetrics: { across: 12, rows: 6, pitch: 80, pitchY: 80, left: 20, top: 80, innerWidth: 1440, innerHeight: 900 },
    mode: 'append',
  });
  assert.equal(addedRes.mode, 'append');
  assert.equal(profileA.widgets.length, 3);
  assert.equal(profileA.widgets[0].data.text, 'My secret note');
  // Profile B untouched
  assert.equal(profileB.widgets.length, 1);
  assert.equal(profileB.widgets[0].data.items[0], 'Ship');

  // Replace then undo restores exact original snapshot
  applyPreset(preset, { setupObj: profileA, settingsObj: settingsA, widgetTypes, mode: 'replace' });
  assert.equal(profileA.widgets.length, 2);
  assert.equal(restoreWidgetsSnapshot(snap, profileA, settingsA), true);
  assert.equal(profileA.widgets.length, 1);
  assert.equal(profileA.widgets[0].id, 'keep_1');
  assert.equal(profileA.widgets[0].data.text, 'My secret note');
});

test('ZIP v2 backup round-trips iconorig:* non-destructive custom icon originals and new metadata', async () => {
  const png1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const store = makeMemStore({
    state: {
      v: 2,
      activeProfile: 'regular',
      profiles: [{
        id: 'regular',
        name: 'Regular',
        apps: [{ id: 'app1', name: 'Test', url: 'https://example.com', icon: { kind: 'data', source: 'custom', hasOriginal: true }, iconFit: { mode: 'cover', autoFit: true, scale: 120, x: 5, y: -5 } }],
        widgets: [],
        wallpaper: 'lumina-alpine-night',
        wallClocks: { 'lumina-alpine-night': { clockStyle: 'depth', clockColor: 'auto', depthStrength: 80, clockTreatment: 'strong' } },
      }],
      shared: { apps: [], widgets: [] },
      settings: { clockColor: 'auto', clockStyle: 'auto', depthStrength: 80 },
    },
    'icon:app1': png1x1,
    'iconorig:app1': png1x1,
  });
  const { blob } = await createBackupArchive({ store, listWallpapers: async () => [], appVersion: '1.2.0' });
  const parsed = await parseBackupFile(new File([blob], 'backup.zip', { type: 'application/zip' }));
  assert.ok(parsed.storageData['icon:app1']?.startsWith('data:image/png;base64,'));
  assert.ok(parsed.storageData['iconorig:app1']?.startsWith('data:image/png;base64,'));
  assert.equal(parsed.storageData.state.profiles[0].wallClocks['lumina-alpine-night'].depthStrength, 80);
  assert.equal(parsed.storageData.state.profiles[0].apps[0].iconFit.mode, 'cover');
});

test('visual overhaul invariants: no native engineSelect, unified editor, and permanent AI standards exist', () => {
  const app = fs.readFileSync('js/app.js', 'utf8');
  const html = fs.readFileSync('newtab.html', 'utf8');
  const css = fs.readFileSync('styles.css', 'utf8');

  assert.ok(!app.includes('id="engineSelect"'), 'Native <select id="engineSelect"> must be replaced by createGlassSelect');
  assert.match(html, /id="wallEditorDialog"/);
  assert.match(html, /id="iconFitPanel"/);
  assert.match(css, /body\.clock-normal \.wall-fg\s*\{\s*z-index:\s*1;\s*opacity:\s*0\s*!important;/);
  assert.match(css, /--scrollbar-thumb:/);
  assert.match(css, /--scrollbar-track:/);

  assert.ok(fs.existsSync('AGENTS.md'));
  for (const skill of ['wallpaper-clock-engine', 'lumina-design-system', 'storage-profiles-migrations', 'extension-qa-performance']) {
    assert.ok(fs.existsSync(`.agents/skills/${skill}/SKILL.md`), `Missing skill ${skill}`);
  }
});

test('deriveAdaptiveClockColor generates harmonious readable gradients (not plain B/W)', () => {
  // Dark starry wallpaper with rich purple/blue palette
  const darkTheme = deriveAdaptiveClockColor(['#6c5ce7', '#4b7bec', '#ff9f43'], { meanLum: 0.14, stdDev: 0.12, tone: 'white' });
  assert.equal(darkTheme.polarity, 'light');
  assert.equal(darkTheme.monochrome, false);
  assert.notEqual(darkTheme.topColor, darkTheme.bottomColor);
  assert.notEqual(darkTheme.midColor, '#ffffff');
  assert.ok(darkTheme.contrast >= 4.5, `Expected >=4.5 contrast on dark sky, got ${darkTheme.contrast}`);

  // Bright alpine sky with cool blue palette
  const lightTheme = deriveAdaptiveClockColor(['#4fa8e0', '#8ecae6'], { meanLum: 0.78, stdDev: 0.08, tone: 'dark' });
  assert.equal(lightTheme.polarity, 'dark');
  assert.equal(lightTheme.monochrome, false);
  assert.notEqual(lightTheme.topColor, lightTheme.bottomColor);
  assert.notEqual(lightTheme.midColor, '#000000');
  assert.ok(lightTheme.contrast >= 4.5, `Expected >=4.5 contrast on bright sky, got ${lightTheme.contrast}`);

  // Pure monochrome wallpaper falls back gracefully
  const monoTheme = deriveAdaptiveClockColor(['#404040', '#808080'], { meanLum: 0.14, stdDev: 0.05, tone: 'white' });
  assert.equal(monoTheme.monochrome, true);
  assert.ok(monoTheme.contrast >= 4.5, `Expected >=4.5 contrast on dark mono sky, got ${monoTheme.contrast}`);

  // When background luminance mathematically caps pure white below 4.5:1 (lum=0.20 -> max 4.20:1),
  // adaptive color escalates shadow/treatment for readability.
  const midLumTheme = deriveAdaptiveClockColor(['#404040', '#808080'], { meanLum: 0.2, stdDev: 0.05, tone: 'white' });
  assert.equal(midLumTheme.monochrome, true);
  assert.ok(midLumTheme.treatment === 'soft' || midLumTheme.treatment === 'strong', `Expected fallback treatment, got ${midLumTheme.treatment}`);
});

test('visual bug regressions stay fixed: clipping padding, no orphaned adv dots, Custom App shortcut', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  const html = fs.readFileSync('newtab.html', 'utf8');
  const app = fs.readFileSync('js/app.js', 'utf8');

  // Bug 8.1 & 8.2: outer ring clearance on wall-grid and cc-row
  assert.match(css, /dialog\.settings \.wall-grid\s*\{[^}]*padding:\s*4px\s+6px\s+5px\s+4px;/);
  assert.match(css, /\.cc-row\s*\{[^}]*padding:\s*6px;/);

  // Bug 8.3 & 8.4: permanent decorative ::after dot on .adv removed
  assert.ok(!css.includes('.adv .s-title::after'), 'Permanent .adv ::after dot must be removed');

  // Custom App shortcut & adaptive clock CSS & refined preset confirmation layout
  assert.match(html, /id="asCustomShortcut"/);
  assert.match(app, /asCustomShortcut/);
  assert.match(css, /body\.clock-adaptive:not\(\.clock-mini\) \.clock/);
  assert.match(css, /\.pc-actions \.ui-cancel\s*\{\s*margin-right:\s*auto;/);
});

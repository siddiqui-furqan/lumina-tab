import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  REGULAR_COLLECTION_ID, WORK_COLLECTION_ID, GAMING_COLLECTION_ID,
  REGULAR_WALLPAPER_IDS, WORK_WALLPAPER_IDS, GAMING_WALLPAPER_IDS,
  makeDefaultCollectionsV12, resolveActiveSelection, normalizeSlideshow,
  coordinateSlideshowAdvance, deleteCollection,
} from '../js/wallpaper-collections.js';
import {
  isAnimatedWebpBytes, classifyWallpaperMime, validateWallpaperFile,
  buildSandboxedHtmlDoc, hasExternalDependencies, makeHtmlWallpaperThumb,
  HTML_WALLPAPER_CSP,
} from '../js/live-wallpaper.js';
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

test('default v1.2 collections install Regular, Work, and Gaming and are deletable', () => {
  const cols = makeDefaultCollectionsV12(1000);
  assert.deepEqual(
    cols.map((c) => c.id),
    [REGULAR_COLLECTION_ID, WORK_COLLECTION_ID, GAMING_COLLECTION_ID],
  );
  assert.equal(cols[0].name, 'Regular Collection');
  assert.equal(cols[1].name, 'Work Collection');
  assert.equal(cols[2].name, 'Gaming Collection');
  assert.equal(cols[0].items.length, 8);
  assert.deepEqual(cols[0].items, REGULAR_WALLPAPER_IDS);
  for (const id of REGULAR_WALLPAPER_IDS) {
    assert.ok(fs.existsSync(`assets/${id}.jpg`), `Missing assets/${id}.jpg`);
    assert.ok(fs.existsSync(`assets/${id}-thumb.jpg`), `Missing assets/${id}-thumb.jpg`);
  }
  assert.equal(cols[1].items.length, 10);
  assert.deepEqual(cols[1].items, WORK_WALLPAPER_IDS);
  // Every Work wallpaper and thumbnail must exist on disk with attribution metadata
  for (const id of WORK_WALLPAPER_IDS) {
    assert.ok(fs.existsSync(`assets/wallpapers/work/${id}.jpg`), `Missing ${id}.jpg`);
    assert.ok(fs.existsSync(`assets/wallpapers/work/${id}-thumb.jpg`), `Missing ${id}-thumb.jpg`);
  }
  const attrs = JSON.parse(fs.readFileSync('assets/wallpapers/work/ATTRIBUTIONS.json', 'utf8'));
  assert.equal(attrs.length, 10);
  assert.ok(attrs.every((a) => a.outputDimensions === '3840x2160' && a.license && a.author && a.sourcePage));
  // Every Gaming live video wallpaper and thumbnail must exist on disk with inventory metadata
  assert.equal(cols[2].items.length, 16);
  assert.deepEqual(cols[2].items, GAMING_WALLPAPER_IDS);
  for (const id of GAMING_WALLPAPER_IDS) {
    assert.ok(fs.existsSync(`assets/wallpapers/gaming/${id}.mp4`), `Missing ${id}.mp4`);
    assert.ok(fs.existsSync(`assets/wallpapers/gaming/${id}-thumb.jpg`), `Missing ${id}-thumb.jpg`);
  }
  const ginv = JSON.parse(fs.readFileSync('assets/wallpapers/gaming/INVENTORY.json', 'utf8'));
  assert.equal(ginv.videos.length, 16);
  assert.equal(ginv.nonConvertiblePackages.length, 1);
  const withoutGaming = deleteCollection(cols, GAMING_COLLECTION_ID, 2000);
  assert.equal(withoutGaming.length, 2);
  assert.ok(!withoutGaming.some((c) => c.id === GAMING_COLLECTION_ID));
});

test('resolveActiveSelection handles individual, multi, single, empty, and deleted collections unambiguously', () => {
  const cols = [
    { id: 'multi', name: 'Multi', items: ['a', 'b', 'c'] },
    { id: 'single', name: 'Single', items: ['b'] },
    { id: 'empty', name: 'Empty', items: [] },
  ];
  const avail = new Set(['a', 'b', 'c', 'fallback']);

  // Individual wallpaper: no collection controls background, slideshow never runs
  const ind = resolveActiveSelection({
    selectionType: 'wallpaper',
    collectionId: 'multi',
    wallpaperId: 'a',
    collections: cols,
    availableIds: avail,
    fallbackId: 'fallback',
  });
  assert.equal(ind.kind, 'wallpaper');
  assert.equal(ind.wallpaperId, 'a');
  assert.equal(ind.collection, null);
  assert.equal(ind.canSlideshow, false);

  // Multi-item collection: only its items are eligible
  const multi = resolveActiveSelection({
    selectionType: 'collection',
    collectionId: 'multi',
    wallpaperId: 'fallback',
    collections: cols,
    availableIds: avail,
    fallbackId: 'fallback',
  });
  assert.equal(multi.kind, 'collection');
  assert.deepEqual(multi.items, ['a', 'b', 'c']);
  assert.equal(multi.wallpaperId, 'a');
  assert.equal(multi.canSlideshow, true);

  // Single-item collection: static wallpaper, no slideshow
  const single = resolveActiveSelection({
    selectionType: 'collection',
    collectionId: 'single',
    wallpaperId: 'a',
    collections: cols,
    availableIds: avail,
    fallbackId: 'fallback',
  });
  assert.equal(single.kind, 'single-collection');
  assert.equal(single.wallpaperId, 'b');
  assert.equal(single.canSlideshow, false);

  // Empty collection: no slideshow, safe fallback
  const empty = resolveActiveSelection({
    selectionType: 'collection',
    collectionId: 'empty',
    wallpaperId: 'a',
    collections: cols,
    availableIds: avail,
    fallbackId: 'fallback',
  });
  assert.equal(empty.kind, 'empty-collection');
  assert.equal(empty.wallpaperId, 'a');
  assert.equal(empty.canSlideshow, false);

  // Deleted collection: falls back safely
  const missing = resolveActiveSelection({
    selectionType: 'collection',
    collectionId: 'deleted_col',
    wallpaperId: 'a',
    collections: cols,
    availableIds: avail,
    fallbackId: 'fallback',
  });
  assert.equal(missing.kind, 'wallpaper');
  assert.equal(missing.wallpaperId, 'a');
  assert.equal(missing.canSlideshow, false);
});

test('coordinateSlideshowAdvance never rotates for individual wallpaper or single-item collections', async () => {
  const store = makeMemStore();
  const indRes = await coordinateSlideshowAdvance({
    scopeKey: 'shared',
    items: ['a', 'b', 'c'],
    slideshow: normalizeSlideshow({ selectionType: 'wallpaper', mode: 'timed' }),
    currentId: 'a',
    reason: 'timed',
    store,
    locks: null,
  });
  assert.equal(indRes.changed, false);
  assert.equal(indRes.reason, 'individual');

  const singleRes = await coordinateSlideshowAdvance({
    scopeKey: 'shared',
    items: ['only'],
    slideshow: normalizeSlideshow({ selectionType: 'collection', mode: 'timed' }),
    currentId: 'only',
    reason: 'timed',
    store,
    locks: null,
  });
  assert.equal(singleRes.changed, false);
  assert.equal(singleRes.reason, 'single');
});

test('live wallpaper validation, classification, animated WebP detection, and HTML CSP sandbox', async () => {
  // Animated WebP with VP8X animation flag (0x02 at byte 20)
  const webpAnim = new Uint8Array(32);
  webpAnim.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  webpAnim.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  webpAnim.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
  webpAnim[20] = 0x02;
  assert.equal(isAnimatedWebpBytes(webpAnim), true);

  const webpStatic = new Uint8Array(32);
  webpStatic.set([0x52, 0x49, 0x46, 0x46], 0);
  webpStatic.set([0x57, 0x45, 0x42, 0x50], 8);
  webpStatic.set([0x56, 0x50, 0x38, 0x58], 12);
  webpStatic[20] = 0x00;
  assert.equal(isAnimatedWebpBytes(webpStatic), false);

  assert.equal(classifyWallpaperMime('video/webm'), 'video');
  assert.equal(classifyWallpaperMime('video/mp4'), 'video');
  assert.equal(classifyWallpaperMime('image/gif'), 'animated');
  assert.equal(classifyWallpaperMime('image/webp', { isAnimatedWebp: true }), 'animated');
  assert.equal(classifyWallpaperMime('image/webp', { isAnimatedWebp: false }), 'photo');
  assert.equal(classifyWallpaperMime('text/html'), 'html');
  assert.equal(classifyWallpaperMime('application/x-msdownload'), null);

  const badFile = new File(['nope'], 'bad.exe', { type: 'application/x-msdownload' });
  const badRes = await validateWallpaperFile(badFile);
  assert.equal(badRes.ok, false);

  const goodVid = new File([new Uint8Array(64)], 'loop.webm', { type: 'video/webm' });
  const vidRes = await validateWallpaperFile(goodVid);
  assert.equal(vidRes.ok, true);
  assert.equal(vidRes.kind, 'video');

  const html = '<!-- <head> fake comment --><html><head><title>Neon</title></head><body><canvas id="c"></canvas></body></html>';
  const wrapped = buildSandboxedHtmlDoc(html);
  assert.ok(wrapped.includes(HTML_WALLPAPER_CSP));
  assert.ok(HTML_WALLPAPER_CSP.includes("base-uri 'none'"));
  assert.ok(HTML_WALLPAPER_CSP.includes("form-action 'none'"));
  assert.ok(HTML_WALLPAPER_CSP.includes("frame-src 'none'"));
  assert.ok(HTML_WALLPAPER_CSP.includes("object-src 'none'"));
  assert.ok(wrapped.indexOf(HTML_WALLPAPER_CSP) > wrapped.indexOf('<head><title>Neon</title>'.slice(0, 6)));
  assert.equal(hasExternalDependencies(html), false);
  assert.equal(hasExternalDependencies('<script src="https://evil.example/a.js"></script>'), true);

  const thumb = makeHtmlWallpaperThumb('Neon Grid');
  assert.equal(thumb.type, 'image/svg+xml');
  assert.ok((await thumb.text()).includes('Neon Grid'));
});

test('ZIP v2 backup round-trips custom live video, animated, and HTML wallpapers', async () => {
  const store = makeMemStore({
    state: {
      v: 2,
      activeProfile: 'regular',
      profiles: [{ id: 'regular', name: 'Regular', apps: [], widgets: [], wallpaper: 'wp_vid' }],
      shared: { apps: [], widgets: [], slideshow: { selectionType: 'wallpaper', collectionId: '' } },
      settings: { minimalMode: false, clockStyle: 'normal' },
    },
  });
  const liveWalls = [
    {
      id: 'wp_vid', name: 'Cyber Loop', createdAt: 1000, kind: 'video', mime: 'video/webm',
      width: 1920, height: 1080, duration: 12.5,
      bg: new Blob([new Uint8Array([1, 2, 3, 4, 5])], { type: 'video/webm' }),
      fg: null,
      thumb: new Blob([new Uint8Array([9, 8, 7])], { type: 'image/jpeg' }),
    },
    {
      id: 'wp_anim', name: 'Pulse', createdAt: 2000, kind: 'animated', mime: 'image/webp',
      width: 1280, height: 720,
      bg: new Blob([new Uint8Array([10, 20, 30])], { type: 'image/webp' }),
      fg: null,
      thumb: new Blob([new Uint8Array([40, 50])], { type: 'image/jpeg' }),
    },
    {
      id: 'wp_html', name: 'Shaders', createdAt: 3000, kind: 'html', mime: 'text/html',
      bg: new Blob(['<canvas></canvas>'], { type: 'text/html' }),
      fg: null,
      thumb: makeHtmlWallpaperThumb('Shaders'),
    },
  ];
  const { blob, manifest } = await createBackupArchive({
    store,
    listWallpapers: async () => liveWalls,
    appVersion: '1.2.0',
  });
  assert.equal(manifest.summary.wallpapers, 3);
  const parsed = await parseBackupFile(new File([blob], 'lumina-backup.zip', { type: 'application/zip' }));
  assert.equal(parsed.wallpapers.length, 3);
  assert.equal(parsed.wallpapers.find((w) => w.id === 'wp_vid').kind, 'video');
  assert.equal(parsed.wallpapers.find((w) => w.id === 'wp_vid').duration, 12.5);
  assert.equal(parsed.wallpapers.find((w) => w.id === 'wp_anim').kind, 'animated');
  assert.equal(parsed.wallpapers.find((w) => w.id === 'wp_html').kind, 'html');
});

test('v1.1.0-style backup without live metadata, minimalMode, or selectionType restores cleanly', async () => {
  const legacyStore = makeMemStore({
    state: {
      v: 2,
      activeProfile: 'chill',
      profiles: [
        { id: 'chill', name: 'Chill', apps: [], widgets: [], wallpaper: 'lumina-alpine-night' },
        { id: 'work', name: 'Work', apps: [], widgets: [], wallpaper: 'lumina-cerro' },
      ],
      shared: { apps: [], widgets: [], slideshow: { collectionId: 'col_lumina_horizon', mode: 'manual' } },
      wallCollections: [{ id: 'col_lumina_horizon', name: 'Lumina Horizon', builtin: true, items: ['lumina-alpine-night'] }],
      settings: { showAdvanced: false },
    },
  });
  const legacyPhoto = [{
    id: 'wp_old_photo',
    name: 'Old Photo',
    createdAt: 1000,
    bg: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' }),
    fg: null,
    thumb: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' }),
  }];
  const { blob } = await createBackupArchive({ store: legacyStore, listWallpapers: async () => legacyPhoto, appVersion: '1.1.0' });
  const parsed = await parseBackupFile(new File([blob], 'lumina-v11.zip', { type: 'application/zip' }));
  assert.equal(parsed.kind, 'zip-v2');
  assert.equal(parsed.storageData.state.activeProfile, 'chill');
  assert.equal(parsed.storageData.state.settings.showAdvanced, false);
  assert.equal(parsed.wallpapers.length, 1);
  assert.equal(parsed.wallpapers[0].kind, 'photo');
});

test('source invariants for bug fixes, Minimal Mode, Clock Style, 250ms hover, and three default modes', () => {
  const app = fs.readFileSync('js/app.js', 'utf8');
  const wallstore = fs.readFileSync('js/wallstore.js', 'utf8');
  const html = fs.readFileSync('newtab.html', 'utf8');
  const css = fs.readFileSync('styles.css', 'utf8');

  // Bug A: wallstore resets cached dbPromise on close/error and retries once
  assert.match(wallstore, /d\.onclose\s*=\s*resetDb/);
  assert.match(wallstore, /InvalidStateError\|closing\|closed/);
  assert.match(app, /verifyActiveWallpaper/);

  // Bug B + edge-hover auto-collapse: unified dockCtrl state machine (250ms reveal, 1000ms hide)
  assert.match(app, /const DOCK_HOVER_DELAY_MS\s*=\s*250/);
  assert.match(app, /const DOCK_HIDE_DELAY_MS\s*=\s*1000/);
  assert.match(app, /const dockCtrl\s*=\s*\{/);
  assert.match(app, /sdlg\?\.addEventListener\('close'/);
  assert.match(app, /addSheet\?\.addEventListener\('close'/);

  // Settings header simplified: concise Minimal toggle + single inline Mode: ... chip
  assert.match(html, /class="sp-head-main"/);
  assert.match(html, />Minimal</);
  assert.ok(!html.includes('spModeBar'));
  assert.ok(!html.includes('Editing mode'));
  assert.match(app, /chip\.textContent\s*=\s*`Mode:\s*\$\{profile\(\)\.name\}`/);

  // Duplicate wallpaper count removed (sr-only live region only)
  assert.ok(!app.includes("wall-lib-count"));
  assert.match(app, /wall-lib-sr/);

  // Minimal hides slideshow and 3D Wallpaper Engine controls
  assert.match(app, /advanced:\s*true,[\s\S]{0,160}wallSlideshowPanel/);
  assert.match(app, /advanced:\s*true,[\s\S]{0,240}engine-dd/);

  // About section shows only the latest published release ZIP
  assert.match(app, /const latest = releasesState\.releases\[0\];/);
  assert.match(app, /Download latest ZIP/);
  assert.ok(!app.includes('releasesState.releases.slice(0, 5)'));

  // Depth Clock checks foreground depth support
  assert.match(app, /function currentWallpaperHasDepth\(\)/);

  // Existing-install migration adds missing v1.2 defaults idempotently
  assert.match(app, /if \(!st\.v12DefaultsInstalled\)/);
  assert.match(app, /GAMING_BUILTINS/);

  // Bug C: compact add wallpaper popover options
  assert.match(css, /\.wall-src-opt\s*\{/);

  // Bug D: applyDockControlsVisibility called in applyAllSettings and switchMode
  assert.match(app, /function applyAllSettings\(\)[\s\S]*?applyDockControlsVisibility\(\)/);

  // Bug E: legacy label removed from UI while LEGACY_BUILTINS remains preserved
  assert.ok(!app.includes("'(legacy)'") && !app.includes('(legacy)'));
  assert.match(app, /const LEGACY_BUILTINS\s*=/);

  // Minimal Mode renamed and reversed
  assert.match(html, /id="minimalMode"/);
  assert.match(html, /Minimal/);
  assert.match(css, /dialog\.settings\.minimal-mode \.adv\s*\{\s*display:\s*none\s*!important;\s*\}/);

  // Clock style Depth vs Normal
  assert.match(app, /key:\s*'clockStyle'/);
  assert.match(css, /body\.clock-normal \.time\s*\{\s*z-index:\s*3;\s*\}/);

  // Live wallpaper DOM elements with strict sandbox on HTML iframe
  assert.match(html, /<video[^>]*id="wallVideo"/);
  assert.match(html, /<iframe[^>]*id="wallHtml"[^>]*sandbox="allow-scripts"/);
  assert.ok(!/<iframe[^>]*id="wallHtml"[^>]*allow-same-origin/.test(html));

  // Three default modes installed on fresh state and all modes deletable
  assert.match(app, /id:\s*'regular',\s*name:\s*'Regular'/);
  assert.match(app, /id:\s*'work',\s*name:\s*'Work'/);
  assert.match(app, /id:\s*'gaming',\s*name:\s*'Gaming'/);
  assert.match(app, /const canDelete\s*=\s*state\.profiles\.length\s*>\s*1/);

  // boot() must never silently overwrite existing/damaged state with freshState()
  assert.match(app, /const isFreshInstall = got\.state == null;/);
  assert.match(app, /refusing to overwrite with defaults/);
});

test('all js/*.js files pass strict ES module syntax checking', () => {
  const files = fs.readdirSync('js').filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const src = fs.readFileSync(`js/${file}`, 'utf8');
    execFileSync(process.execPath, ['--input-type=module', '--check'], {
      input: src,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  }
});

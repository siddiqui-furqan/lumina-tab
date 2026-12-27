import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { stepEngineIndex, ENGINES } from '../js/search.js';
import {
  DEFAULT_COLLECTION_ID,
  DEFAULT_WALLPAPER_IDS,
  makeDefaultCollection,
  normalizeSlideshow,
  ensureCollections,
  createCollection,
  renameCollection,
  deleteCollection,
  addWallpaperToCollection,
  removeWallpaperFromCollection,
  removeWallpaperFromAllCollections,
  reorderCollectionItems,
  resolveCollectionItems,
  pickNextWallpaper,
  coordinateSlideshowAdvance,
  slideshowStateKey,
  formatIntervalLabel,
} from '../js/wallpaper-collections.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeMemoryStore(initial = {}) {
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
  };
}

test('default Lumina Horizon collection includes all 5 new wallpaper assets on disk', () => {
  const def = makeDefaultCollection();
  assert.equal(def.id, DEFAULT_COLLECTION_ID);
  assert.equal(def.items.length, 5);
  assert.deepEqual(def.items, DEFAULT_WALLPAPER_IDS);
  for (const id of DEFAULT_WALLPAPER_IDS) {
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', `${id}.jpg`)), `Missing ${id}.jpg`);
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', `${id}-fg.webp`)), `Missing ${id}-fg.webp`);
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', `${id}-thumb.jpg`)), `Missing ${id}-thumb.jpg`);
  }
});

test('collection create, rename, add, remove, reorder, and delete lifecycle', () => {
  let cols = ensureCollections(undefined, 1000);
  assert.equal(cols.length, 1);
  assert.equal(cols[0].id, DEFAULT_COLLECTION_ID);

  // Create
  const created = createCollection(cols, { name: 'Evening Focus', description: 'Calm dusk tones', items: ['lumina-tatra', 'custom_1'] }, 2000);
  cols = created.collections;
  const cid = created.collection.id;
  assert.equal(cols.length, 2);
  assert.deepEqual(created.collection.items, ['lumina-tatra', 'custom_1']);

  // Rename
  cols = renameCollection(cols, cid, 'Late Night', 'Updated desc', 3000);
  const renamed = cols.find((c) => c.id === cid);
  assert.equal(renamed.name, 'Late Night');
  assert.equal(renamed.description, 'Updated desc');

  // Add (deduplicated)
  cols = addWallpaperToCollection(cols, cid, 'lumina-alpine-night', 4000);
  cols = addWallpaperToCollection(cols, cid, 'lumina-alpine-night', 4001);
  assert.deepEqual(cols.find((c) => c.id === cid).items, ['lumina-tatra', 'custom_1', 'lumina-alpine-night']);

  // Reorder
  cols = reorderCollectionItems(cols, cid, 2, 0, 5000);
  assert.deepEqual(cols.find((c) => c.id === cid).items, ['lumina-alpine-night', 'lumina-tatra', 'custom_1']);

  // Remove single & prune deleted custom wallpaper across all collections
  cols = removeWallpaperFromCollection(cols, cid, 'lumina-tatra', 6000);
  assert.deepEqual(cols.find((c) => c.id === cid).items, ['lumina-alpine-night', 'custom_1']);
  cols = removeWallpaperFromAllCollections(cols, 'custom_1', 7000);
  assert.deepEqual(cols.find((c) => c.id === cid).items, ['lumina-alpine-night']);

  // Custom collection deletes cleanly
  cols = deleteCollection(cols, cid, 8000);
  assert.equal(cols.length, 1);
  assert.equal(cols[0].id, DEFAULT_COLLECTION_ID);

  // Default collection is also deletable cleanly (v1.2+)
  cols = deleteCollection(cols, DEFAULT_COLLECTION_ID, 9000);
  assert.equal(cols.length, 0);
});

test('slideshow normalization clamps intervals and formats labels', () => {
  assert.equal(normalizeSlideshow({ mode: 'timed', intervalMinutes: 0 }).intervalMinutes, 1);
  assert.equal(normalizeSlideshow({ mode: 'timed', intervalMinutes: 5000 }).intervalMinutes, 1440);
  assert.equal(normalizeSlideshow({ mode: 'invalid', order: 'bad' }).mode, 'manual');
  assert.equal(normalizeSlideshow({ mode: 'invalid', order: 'bad' }).order, 'sequential');
  assert.equal(formatIntervalLabel(5), '5 min');
  assert.equal(formatIntervalLabel(60), '1 hour');
  assert.equal(formatIntervalLabel(120), '2 hours');
});

test('sequential and random rotation avoid immediate repeats and handle empty/single lists', () => {
  const items = ['a', 'b', 'c', 'd'];
  assert.equal(pickNextWallpaper([]), null);
  assert.deepEqual(pickNextWallpaper(['only']), { id: 'only', index: 0 });

  // Sequential wrap-around
  assert.equal(pickNextWallpaper(items, { currentId: 'a', order: 'sequential' }).id, 'b');
  assert.equal(pickNextWallpaper(items, { currentId: 'd', order: 'sequential' }).id, 'a');

  // Random never immediately repeats currentId or lastId when pool allows
  for (let i = 0; i < 40; i++) {
    const picked = pickNextWallpaper(items, { currentId: 'b', lastId: 'a', order: 'random', avoidRepeat: true, rng: () => (i % 10) / 10 });
    assert.notEqual(picked.id, 'b');
    assert.notEqual(picked.id, 'a');
  }

  // resolveCollectionItems filters deleted custom wallpaper refs
  assert.deepEqual(resolveCollectionItems({ items: ['a', 'deleted', 'c'] }, ['a', 'b', 'c']), ['a', 'c']);
});

test('multi-tab coordination prevents double rotation and handles restart/paused/empty states', async () => {
  const mem = makeMemoryStore();
  const cfg = { collectionId: DEFAULT_COLLECTION_ID, mode: 'timed', intervalMinutes: 15, order: 'sequential', avoidRepeat: true, paused: false };
  const items = ['a', 'b', 'c'];

  // First due rotation succeeds
  const r1 = await coordinateSlideshowAdvance({ scopeKey: 'shared', items, slideshow: cfg, currentId: 'a', reason: 'timed', now: 1000, store: mem, locks: null });
  assert.equal(r1.changed, true);
  assert.equal(r1.id, 'b');
  assert.equal(r1.state.nextChangeAt, 1000 + 15 * 60_000);

  // Second tab fires before nextChangeAt: skipped safely
  const r2 = await coordinateSlideshowAdvance({ scopeKey: 'shared', items, slideshow: cfg, currentId: 'a', reason: 'timed', now: 2000, store: mem, locks: null });
  assert.equal(r2.changed, false);
  assert.equal(r2.reason, 'not-due');
  assert.equal(r2.id, 'b');

  // After browser restart past nextChangeAt: resumes and advances
  const r3 = await coordinateSlideshowAdvance({ scopeKey: 'shared', items, slideshow: cfg, currentId: 'b', reason: 'timed', now: 1000 + 16 * 60_000, store: mem, locks: null });
  assert.equal(r3.changed, true);
  assert.equal(r3.id, 'c');

  // Web Locks contention skips cleanly
  const busyLock = { async request(_name, _opts, cb) { return cb(null); } };
  const rBusy = await coordinateSlideshowAdvance({ scopeKey: 'shared', items, slideshow: cfg, currentId: 'c', reason: 'newtab', now: 2000 + 16 * 60_000, store: mem, locks: busyLock });
  assert.equal(rBusy.changed, false);
  assert.equal(rBusy.reason, 'locked');

  // Paused ignores automatic trigger, but manual Next still works
  const pausedCfg = { ...cfg, paused: true };
  const rPaused = await coordinateSlideshowAdvance({ scopeKey: 'shared', items, slideshow: pausedCfg, currentId: 'c', reason: 'timed', now: 999999999, store: mem, locks: null });
  assert.equal(rPaused.changed, false);
  const rManual = await coordinateSlideshowAdvance({ scopeKey: 'shared', items, slideshow: pausedCfg, currentId: 'c', reason: 'manual', now: 999999999, store: mem, locks: null });
  assert.equal(rManual.changed, true);
  assert.equal(rManual.id, 'a');

  // Empty collection fails gracefully
  const rEmpty = await coordinateSlideshowAdvance({ scopeKey: 'shared', items: [], slideshow: cfg, currentId: 'a', reason: 'manual', now: 999999999, store: mem, locks: null });
  assert.equal(rEmpty.changed, false);
  assert.equal(rEmpty.reason, 'empty');

  // Separate setups use isolated storage keys
  assert.notEqual(slideshowStateKey('shared'), slideshowStateKey('mode:work'));
  assert.notEqual(slideshowStateKey('mode:chill'), slideshowStateKey('mode:work'));
});

test('legacy wallpaper scenes and migration stay intact without overwriting user choices', () => {
  const appJs = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  const catalogJs = fs.readFileSync(path.join(ROOT, 'js', 'wallpaper-catalog.js'), 'utf8');
  for (const legacyId of ['builtin', 'dusk', 'glen', 'mist']) {
    assert.ok(catalogJs.includes(`${legacyId}:`), `Legacy scene ${legacyId} must remain in LEGACY_BUILTINS`);
  }
  assert.ok(appJs.includes('LEGACY_BUILTINS'));
  assert.ok(appJs.includes('LUMINA_BUILTINS'));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'wallpaper.jpg')));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'wallpaper-dusk.jpg')));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'wallpaper-glen.jpg')));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'wallpaper-mist.jpg')));
});

test('dock controls visibility lives in Toolbar, contracts cleanly, and supports keyboard/touch/reduced-motion', () => {
  const appJs = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'newtab.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

  assert.ok(appJs.includes("dockControlsVisibility: 'always'"), 'Default must stay always visible');
  const matches = appJs.match(/key:\s*'dockControlsVisibility'/g) || [];
  assert.equal(matches.length, 1, 'dockControlsVisibility must appear exactly once (no duplicate)');
  const toolbarIdx = appJs.indexOf("id: 'toolbar'");
  const appbarIdx = appJs.indexOf("id: 'appbar'");
  const settingIdx = appJs.indexOf("key: 'dockControlsVisibility'");
  assert.ok(settingIdx > toolbarIdx && settingIdx < appbarIdx, 'Setting must be in Toolbar, not App bar');
  assert.ok(html.includes('id="dockFixed"'), 'dockFixed id required');
  assert.ok(html.includes('id="dockEdgeZone"'), 'Right-edge activation zone required');
  assert.ok(css.includes('max-width: 0;'), 'Must contract glass container when hidden');
  assert.ok(css.includes('visibility: hidden;'), 'Must hide tiles visually while collapsed');
  assert.ok(css.includes(':focus-within'), 'Keyboard focus must reveal dock controls');
  assert.ok(css.includes('@media (hover: none)'), 'Touch/no-hover fallback required');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'Reduced motion support required');
  assert.ok(appJs.includes('1000'), 'Approx 1s continuous hover delay required');
  assert.ok(!css.match(/body\.dock-ctrl-hover\s+\.dock-fixed[^{]*\{[^}]*display\s*:\s*none/), 'Must never use display:none on dock-fixed');
});

test('search engine wheel cycling wraps dynamically over configured ENGINES', () => {
  assert.equal(stepEngineIndex(0, ENGINES.length, 1), 1);
  assert.equal(stepEngineIndex(ENGINES.length - 1, ENGINES.length, 1), 0);
  assert.equal(stepEngineIndex(0, ENGINES.length, -1), ENGINES.length - 1);
  assert.equal(stepEngineIndex(3, ENGINES.length, -1), 2);
  const searchJs = fs.readFileSync(path.join(ROOT, 'js', 'search.js'), 'utf8');
  assert.ok(searchJs.includes("engineBtn.addEventListener('wheel'"), 'Wheel listener must attach strictly to engineBtn');
  assert.ok(searchJs.includes('{ passive: false }'), 'Wheel listener must be non-passive to preventDefault safely');
});

test('pre-boot slideshow resolution runs before first applyWallpaper and uses themed glass selects', () => {
  const appJs = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  const catalogJs = fs.readFileSync(path.join(ROOT, 'js', 'wallpaper-catalog.js'), 'utf8');
  const preBootIdx = appJs.indexOf('runSlideshowOnOpen({ preBoot: true })');
  const firstApplyIdx = appJs.indexOf('applyWallpaper();', preBootIdx - 400);
  assert.ok(preBootIdx > 0 && firstApplyIdx > preBootIdx, 'Slideshow must resolve before first applyWallpaper()');
  assert.ok(appJs.includes('function createGlassSelect('), 'Must provide Lumina-native glass select component');
  assert.ok(catalogJs.includes("'lumina-tatra':"), 'Legacy lumina-tatra must stay in LEGACY_BUILTINS');
  assert.ok(DEFAULT_WALLPAPER_IDS.includes('lumina-alps'), 'Cloudline Alps must be in default Lumina Horizon collection');
});

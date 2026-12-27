import { note } from './quiet-errors.js'; // first: keeps handled failures off chrome://extensions
import * as store from './store.js';
import {
  normalizeUrl, prettyName, scanPage, resolveIcon, resolveLocalIcon,
  iconFromImageUrl, iconFromFile, letterTile, SOURCE_LABEL, ICON_PIPELINE, imageBlobFromUrl,
  DEFAULT_ICON_FIT, normalizeIconFit, renderFittedIcon,
} from './icons.js';
import { fetchCurrent, searchCities, currentPosition, iconSvg, describe } from './weather.js';
import { buildSettings } from './settings-ui.js';
import { uiConfirm, uiAlert, uiPrompt, ensureDialogStyle } from './ui-dialog.js';
import { createWidgetLayer, WIDGET_TYPES, isKnownWidget, moveModeMenuItem, showMoveModeMenu } from './widgets.js';
import { createSearch, ENGINES } from './search.js';
import { flip, exit, measure, play, reducedMotion } from './motion.js';
import { limitDrag, dropPosition } from './clock-drag.js';
import { openNotes, NOTES_ICON } from './notes.js';
import { setClock24 } from './timefmt.js';
import { loadGoogleAccounts } from './google-widget.js';
import {
  checkForUpdate, checkUpdateStatus, dismissUpdate, currentVersion,
  formatLastChecked, getInstallChannelInfo, PRODUCT_NAME, REPO, REPO_URL, RELEASES_URL,
} from './updates.js';
import {
  canUseFolderUpdater, canReloadExtension, getSavedFolderState, chooseInstallFolder, forgetFolder,
  installRelease, getRecoveryJournal, recoverInterruptedUpdate, clearRecoveryJournal,
  getLastInstalledUpdate,
} from './updater.js';
import { pictureColors, clockFillFor, swatchBg, BASE_SWATCHES } from './palette.js';
import { iconGridPanel, iconSvg as libIconSvg } from './icon-library.js';
import { createBackupArchive, parseBackupFile, applyBackupPlan } from './backup.js';
import {
  BUILTIN_PRESETS, createCustomPreset, applyPreset, renameCustomPreset, deleteCustomPreset,
  describePreset, snapshotWidgets, restoreWidgetsSnapshot,
} from './presets.js';
import {
  BUILTINS, LUMINA_BUILTINS, WORK_BUILTINS, GAMING_BUILTINS, LEGACY_BUILTINS as CATALOG_LEGACY_BUILTINS,
  getWallpaperMeta, resolveEffectiveClockStyle, effectiveWallpaperPreset,
} from './wallpaper-catalog.js';
import { ContrastCache, contrastCacheKey, estimateClockBand, sampleMediaContrast, deriveAdaptiveClockColor } from './clock-contrast.js';
import {
  hostOf, isPopCacheFresh, resolvePickerDisplaySrc, filterWidgetEntries,
  APP_CATEGORIES, APP_CATALOG, pickerHeading, filterCatalogApps,
} from './picker-utils.js';
import {
  DEFAULT_COLLECTION_ID, REGULAR_COLLECTION_ID, WORK_COLLECTION_ID, GAMING_COLLECTION_ID,
  DEFAULT_WALLPAPER_IDS, REGULAR_WALLPAPER_IDS, WORK_WALLPAPER_IDS, GAMING_WALLPAPER_IDS, DEFAULT_SLIDESHOW_INTERVALS,
  makeDefaultCollection, makeDefaultCollectionsV12, makeDefaultSlideshow, normalizeSlideshow,
  ensureCollections, getCollection, createCollection, renameCollection, deleteCollection,
  addWallpaperToCollection, removeWallpaperFromCollection, removeWallpaperFromAllCollections,
  reorderCollectionItems, resolveCollectionItems, resolveActiveSelection, coordinateSlideshowAdvance,
  slideshowStateKey, formatIntervalLabel,
} from './wallpaper-collections.js';
import {
  WALLPAPER_FILE_ACCEPT, validateWallpaperFile, kindLabel, isLiveKind,
  buildSandboxedHtmlDoc, hasExternalDependencies, makeHtmlWallpaperThumb,
} from './live-wallpaper.js';

// Built-in Notes app: a tile like any other, opening the notes overlay (newtab.html#notes).
const NOTES_URL = new URL('newtab.html#notes', location.href).href;
const notesApp = () => ({ id: 'notes_' + Math.random().toString(36).slice(2, 8), name: 'Notes', url: NOTES_URL, builtin: 'notes', icon: { kind: 'builtin', source: 'custom' } });
import {
  listWallpapers, getWallpaper, putWallpaper, deleteWallpaper, clearWallpapers, engineInstalled, downloadEngine, removeEngine, MODEL_SIZE_MB,
} from './wallstore.js';

const $ = (s, el = document) => el.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const ICON_TTL = 1000 * 60 * 60 * 24 * 30; // re-check cached icons monthly

const DEFAULT_SETTINGS = {
  brandfetchId: '',
  clock24: false,
  clockMini: false,    // small clock in the top bar instead of the big one
  night: false,
  barStyle: 'bar',     // 'bar' | 'drawer'
  barCount: 8,         // icons visible in the app bar
  barScale: 100,       // % size of the app bar and its icons
  minimalMode: false,  // off = all settings visible; on = essential settings only
  showAdvanced: false, // kept for legacy migration compatibility
  widgetsShown: true,      // top-right button shows / hides widgets
  searchOn: true,          // search bar above the bar / Keep watching
  searchEngine: 'google',  // last service used in the search bar
  watchOn: true,           // Keep watching row; off gives widgets more room
  watchInWork: false,      // Keep watching also in Work mode
  continueWatching: true, // Keep watching: Prime Video
  watchNetflix: true,      // Keep watching: Netflix
  watchHotstar: true,      // Keep watching: JioHotstar
  modesOn: true,           // false = one mode: no Chill/Work switcher
  splitModes: false,       // "Separate setups": Chill and Work keep their own settings
  updateCheck: true,       // once a day, ask GitHub whether a newer Lumina Tab is out
  weatherOn: false,        // off until you turn it on (it needs a location)
  weatherUnit: 'celsius',  // 'celsius' | 'fahrenheit'
  weatherLoc: null,        // null = not set yet, { auto: true } = my location, else a city { name, lat, lon }
  clockScale: 100,     // % of the default clock size
  clockWeight: 400,    // 200–700 (variable font)
  clockColor: 'auto',  // 'auto' (adaptive contrast) | 'white' | 'dark' | 'w0'–'w4' | 'custom' (legacy 'default' treated as 'auto')
  clockCustom: '#ffb36b',  // the colour picker's choice
  clockTreatment: 'auto',  // 'auto' | 'none' | 'soft' | 'strong' (shadow/contrast treatment)
  depthStrength: 100,      // 0–100: occlusion strength of foreground depth layer (where supported)
  wallBlur: 0,             // 0–20: how much the wallpaper is blurred
  clockStyle: 'auto',      // 'auto' | 'depth' | 'normal'
  clockFade: 0,            // 0–100: how much the clock fades out toward its bottom
  clockSeconds: false,     // Clock → Show seconds (per wallpaper)
  // Minimal top bar: each control can be hidden on its own (global, not per wallpaper)
  showSettingsBtn: true,
  showAddBtn: true,
  showNightBtn: true,
  showWidgetsBtn: true,
  headerVisibility: 'always', // 'always' | 'hover'
  dockControlsVisibility: 'always', // 'always' | 'hover'
};

// Services that can show a "Keep watching" card. To add one: a content-script
// adapter (js/watch-<id>.js) plus an entry here.
const WATCH_SERVICES = [
  { id: 'prime', name: 'Prime Video', setting: 'continueWatching', color: '#1399ff', match: /primevideo\.com|amazon\.[a-z.]+\/(gp\/video|prime)/i },
  { id: 'netflix', name: 'Netflix', setting: 'watchNetflix', color: '#e50914', match: /netflix\.com/i },
  { id: 'hotstar', name: 'JioHotstar', setting: 'watchHotstar', color: '#1f6fe5', match: /hotstar\.com/i },
];
const watchKey = (id) => 'watch:' + id;


// The clock belongs to the wallpaper on each mode. profile.wallClocks[wallpaperId] keeps
// position (`top`), the CLOCK_KEYS, and whether the date shows. Switching pictures
// restores that picture's clock instead of carrying the last one over.
const CLOCK_KEYS = ['clock24', 'clockMini', 'clockStyle', 'clockScale', 'clockWeight', 'clockColor', 'clockCustom', 'clockFade', 'clockSeconds', 'depthStrength', 'clockTreatment'];
const activeOf = (st) => st.profiles.find((p) => p.id === st.activeProfile);
const wallKey = (p) => p?.wallpaper || 'builtin';
function clockDefaults(id) {
  const meta = getWallpaperMeta(id, currentWallRec?.id === id ? currentWallRec : null);
  const preset = effectiveWallpaperPreset(meta, null);
  const d = {};
  for (const k of CLOCK_KEYS) d[k] = DEFAULT_SETTINGS[k];
  d.clockStyle = preset.clockStyle || 'auto';
  d.clockColor = preset.clockColor || 'auto';
  d.clockCustom = preset.clockCustom || DEFAULT_SETTINGS.clockCustom;
  d.clockScale = preset.clockScale ?? DEFAULT_SETTINGS.clockScale;
  d.clockWeight = preset.clockWeight ?? DEFAULT_SETTINGS.clockWeight;
  d.clockFade = preset.clockFade ?? DEFAULT_SETTINGS.clockFade;
  d.depthStrength = preset.depthStrength ?? 100;
  d.clockTreatment = preset.clockTreatment || 'auto';
  return d;
}
function stashClock(st = state) {
  const p = st?.profiles && activeOf(st);
  if (!p) return;
  const id = wallKey(p);
  const prev = p.wallClocks?.[id] || {};
  const next = { ...prev };
  for (const k of CLOCK_KEYS) next[k] = st.settings[k];
  if ('showDate' in st.settings) next.showDate = st.settings.showDate;
  else delete next.showDate;
  p.wallClocks = { ...p.wallClocks, [id]: next };
}
function loadClock(st = state) {
  const p = activeOf(st);
  if (!p) return;
  const id = wallKey(p);
  const saved = p.wallClocks?.[id];
  const d = clockDefaults(id);
  for (const k of CLOCK_KEYS) st.settings[k] = saved && k in saved ? saved[k] : d[k];
  if (saved && 'showDate' in saved) st.settings.showDate = saved.showDate;
  else delete st.settings.showDate;
}

// Settings that always stay the same in both modes, even with separate setups.
const SHARED_KEYS = ['searchEngine', 'searchApps', 'searchNewTab', 'searchRemember', 'searchAnywhere', 'searchHints', 'modesOn', 'splitModes', 'minimalMode', 'showAdvanced', 'brandfetchId', 'weatherLoc', 'builtinClockTop', 'updateCheck'];

const cloneData = (v) => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

function appsDifferFromDefault(p) {
  const meta = modeMeta(p?.id);
  if (!meta) return !!(p?.apps || []).filter((a) => a.builtin !== 'notes').length;
  const actual = (p?.apps || []).filter((a) => a.builtin !== 'notes').map((a) => a.url);
  const expected = meta.defaults.map(([, u]) => u);
  return actual.length !== expected.length || actual.some((u, i) => u !== expected[i]);
}

function normalizeAppNotes(apps, addIfMissing) {
  const list = apps || [];
  if (addIfMissing && !list.some((a) => a.builtin === 'notes')) list.push(notesApp());
  for (const a of list) if (a.builtin === 'notes') a.url = NOTES_URL; // the extension's address can change
  return list;
}

/**
 * Bring stored state up to date and line it up with the active mode:
 *  - wallpapers and clocks live on each mode (profile.wallpaper / profile.wallClocks)
 *  - when splitModes is off, dock apps, widgets, and preferences live in state.shared
 *    while existing per-profile data stays preserved on state.profiles
 *  - when splitModes is on, state.settings is the active mode's settings and
 *    the other modes' settings are kept in state.modeSettings.
 */
function normalize(st) {
  st = migrate(st);
  // Drop unknown or retired widget types (such as removed tabgroups or hand-edited entries)
  // from both per-profile and shared setups so they cannot break startup.
  for (const p of st.profiles || []) {
    if (Array.isArray(p.widgets)) p.widgets = p.widgets.filter((w) => w && isKnownWidget(w.type));
  }
  if (Array.isArray(st.shared?.widgets)) {
    st.shared.widgets = st.shared.widgets.filter((w) => w && isKnownWidget(w.type));
  }
  st.settings = { ...DEFAULT_SETTINGS, ...st.settings };
  // One-time safe migration from legacy "Advanced" toggle to reversed "Minimal Mode".
  // Existing installs that explicitly had Advanced OFF keep their compact view (minimalMode: true);
  // existing installs with Advanced ON stay expanded (minimalMode: false).
  // Fresh installations default to minimalMode: false (all settings visible).
  if (!st.minimalModeMigrated) {
    if (st.settings.showAdvanced === true) st.settings.minimalMode = false;
    else if (st.settings.showAdvanced === false) st.settings.minimalMode = true;
    else st.settings.minimalMode = false;
    st.minimalModeMigrated = true;
  }
  st.settings.minimalMode = !!st.settings.minimalMode;
  if (!['auto', 'normal', 'depth'].includes(st.settings.clockStyle)) {
    st.settings.clockStyle = 'auto';
  }
  if (st.settings.clockColor === 'default' || !st.settings.clockColor) {
    st.settings.clockColor = 'auto';
  }
  if (!['auto', 'none', 'soft', 'strong'].includes(st.settings.clockTreatment)) {
    st.settings.clockTreatment = 'auto';
  }
  const ds = Number(st.settings.depthStrength);
  st.settings.depthStrength = Number.isFinite(ds) ? Math.max(0, Math.min(100, Math.round(ds))) : 100;
  // "No location" used to mean "my location": keep that for anyone who already had weather on.
  if (!st.wxLocSet) {
    if (st.settings.weatherOn && !st.settings.weatherLoc) st.settings.weatherLoc = { auto: true };
    st.wxLocSet = true;
  }
  // Notes sits in every mode once by default; after that, removing it is respected.
  const addNotes = !st.notesAdded;
  for (const p of st.profiles) {
    p.apps = normalizeAppNotes(p.apps, addNotes);
    p.widgets = p.widgets || [];
    if (p.showSearch === undefined) p.showSearch = st.settings.searchOn !== false;
    if (p.showWatch === undefined) p.showWatch = st.settings.watchOn !== false && (p.id !== 'work' || !!st.settings.watchInWork);
  }
  // Migrate legacy per-profile-only saves into state.shared without deleting per-profile records:
  // ambiguous pre-existing setups stay preserved on their profiles for when Separate setups is turned on.
  if (!st.shared) {
    const src = activeOf(st) || st.profiles[0];
    st.shared = {
      apps: cloneData(src?.apps || []),
      widgets: cloneData(src?.widgets || []),
      showSearch: src?.showSearch !== false,
      showWatch: src?.showWatch !== false,
    };
    for (const p of st.profiles) {
      if (p.hasSeparate === undefined) {
        p.hasSeparate = !!st.settings.splitModes
          || (p.widgets || []).length > 0
          || appsDifferFromDefault(p)
          || !!st.modeSettings?.[p.id];
      }
    }
  } else {
    st.shared.apps = normalizeAppNotes(st.shared.apps, addNotes);
    st.shared.widgets = st.shared.widgets || [];
    if (st.shared.showSearch === undefined) st.shared.showSearch = st.settings.searchOn !== false;
    if (st.shared.showWatch === undefined) st.shared.showWatch = st.settings.watchOn !== false;
  }
  st.notesAdded = true;
  if (!Array.isArray(st.presets)) st.presets = [];
  st.wallCollections = ensureCollections(st.wallCollections, Date.now(), { allowEmpty: !!st.v12DefaultsInstalled });
  if (!st.v11AlpsDefault) {
    const defCol = st.wallCollections.find((c) => c.id === DEFAULT_COLLECTION_ID && c.builtin);
    if (defCol && defCol.items.includes('lumina-tatra') && !defCol.items.includes('lumina-alps')) {
      defCol.items = defCol.items.map((id) => (id === 'lumina-tatra' ? 'lumina-alps' : id));
    }
    st.v11AlpsDefault = true;
  }
  // One-time idempotent v1.2 default installation for existing installations:
  // - Preserves all existing collections, modes, custom names, wallpapers, and settings untouched.
  // - Adds missing Regular/Work/Gaming default collections (by ID).
  // - Adds missing Gaming mode mapped to Gaming Collection.
  // - Marks v12DefaultsInstalled = true so deleted defaults never silently reappear.
  if (!st.v12DefaultsInstalled) {
    const existingColIds = new Set(st.wallCollections.map((c) => c.id));
    for (const defCol of makeDefaultCollectionsV12()) {
      if (!existingColIds.has(defCol.id)) {
        st.wallCollections.push(defCol);
        existingColIds.add(defCol.id);
      }
    }
    const hasGaming = st.profiles.some((p) => p.id === 'gaming');
    if (!hasGaming) {
      const gm = MODES.find((m) => m.id === 'gaming');
      if (gm) {
        const gamingApps = normalizeAppNotes(
          gm.defaults.map(([name, url]) => ({ id: uid(), name, url, icon: null })),
          true,
        );
        st.profiles.push({
          id: gm.id,
          name: gm.name,
          apps: gamingApps,
          widgets: [],
          wallpaper: 'gaming-crown-shadow',
          slideshow: makeDefaultSlideshow(GAMING_COLLECTION_ID, 'collection'),
          showSearch: st.settings.searchOn !== false,
          showWatch: false,
          wallClocks: {},
          hasSeparate: !!st.settings.splitModes,
        });
        if (st.settings.splitModes && st.modeSettings && !st.modeSettings.gaming) {
          st.modeSettings.gaming = { ...st.settings };
        }
      }
    }
    st.v12DefaultsInstalled = true;
  }
  // One-time addition of newly converted QHD HTML/WebGL gaming MP4s to existing Gaming Collection (if not deleted).
  if (!st.v12GamingQhdAdded) {
    const gCol = st.wallCollections.find((c) => c.id === GAMING_COLLECTION_ID);
    if (gCol && Array.isArray(gCol.items)) {
      gCol.items = [...new Set([...gCol.items, ...GAMING_WALLPAPER_IDS])];
    }
    st.v12GamingQhdAdded = true;
  }
  const fallbackColId = st.wallCollections[0]?.id || DEFAULT_COLLECTION_ID;
  st.shared.slideshow = normalizeSlideshow(st.shared.slideshow, fallbackColId);
  for (const p of st.profiles) p.slideshow = normalizeSlideshow(p.slideshow, fallbackColId);
  // Older versions had one wallpaper for everything.
  const legacyWall = st.settings.wallpaper;
  for (const p of st.profiles) if (!p.wallpaper) p.wallpaper = legacyWall || 'builtin';
  delete st.settings.wallpaper;
  // Prairie became Chill's wallpaper: switch Chill over once if it still had the old default.
  if (!st.prairieDefault) {
    const chill = st.profiles.find((p) => p.id === 'chill');
    if (chill?.wallpaper === 'builtin') { chill.wallpaper = 'dusk'; if (chill.clock) delete chill.clock.top; }
    st.prairieDefault = true;
  }
  // Dusk replaced Prairie as Chill's built-in wallpaper.
  for (const p of st.profiles) if (p.wallpaper === 'prairie') p.wallpaper = 'dusk';
  if (!st.duskDefault) {
    const chill = st.profiles.find((p) => p.id === 'chill');
    if (chill?.wallpaper === 'dusk' && chill.clock?.clockFade == null) chill.clock = { ...chill.clock, clockFade: 30 };
    st.duskDefault = true;
  }
  // Which settings sections are open stays in this tab. A new tab starts with them closed.
  delete st.settings.openSections;
  st.modeSettings = st.modeSettings || {};
  for (const ms of Object.values(st.modeSettings)) delete ms.openSections;
  // Older saves kept one clock per mode. That clock stays with the wallpaper it was set on.
  for (const p of st.profiles) {
    if (p.wallClocks) continue;
    const snap = { ...(p.clock || {}) };
    // Without separate setups the shared settings are the active mode's clock, so the other mode keeps its own.
    const src = st.settings.splitModes
      ? (p.id === st.activeProfile ? st.settings : st.modeSettings[p.id])
      : (p.id === st.activeProfile ? st.settings : null);
    if (src) for (const k of CLOCK_KEYS) if (k in src) snap[k] = src[k];
    if (src && 'showDate' in src) snap.showDate = src.showDate;
    else if (!st.settings.splitModes && 'showDate' in st.settings) snap.showDate = st.settings.showDate;
    p.wallClocks = Object.keys(snap).length ? { [p.wallpaper || 'builtin']: snap } : {};
  }
  if (st.settings.splitModes && st.settingsMode && st.settingsMode !== st.activeProfile) {
    swapSettings(st, st.settingsMode, st.activeProfile);
  }
  if (st.settings.splitModes) st.settingsMode = st.activeProfile;
  loadClock(st);
  return st;
}

/** Park the current mode's settings and load the next mode's (keeping shared ones). */
function swapSettings(st, from, to) {
  st.modeSettings[from] = { ...st.settings };
  const next = st.modeSettings[to] ? { ...DEFAULT_SETTINGS, ...st.modeSettings[to] } : { ...st.settings };
  for (const k of SHARED_KEYS) next[k] = st.settings[k];
  st.settings = next;
  st.settingsMode = to;
}

/** Toggle "Separate setups" while preserving both shared and per-profile setups. */
function setSplitModes(on) {
  const next = !!on;
  if (next === !!state.settings.splitModes) return;
  const cur = profile();
  state.settings.splitModes = next;
  if (next) {
    cur.apps = cloneData(state.shared.apps || []);
    cur.widgets = cloneData(state.shared.widgets || []);
    cur.showSearch = state.shared.showSearch !== false;
    cur.showWatch = state.shared.showWatch !== false;
    cur.hasSeparate = true;
    state.modeSettings[cur.id] = { ...state.settings };
    for (const p of state.profiles) {
      if (p.id === cur.id) continue;
      if (!p.hasSeparate) {
        p.apps = cloneData(state.shared.apps || []);
        p.widgets = cloneData(state.shared.widgets || []);
        p.showSearch = state.shared.showSearch !== false;
        p.showWatch = state.shared.showWatch !== false;
        p.hasSeparate = true;
        state.modeSettings[p.id] = { ...state.settings };
      } else {
        state.modeSettings[p.id] = state.modeSettings[p.id]
          ? { ...DEFAULT_SETTINGS, ...state.modeSettings[p.id] }
          : { ...state.settings };
        for (const k of SHARED_KEYS) state.modeSettings[p.id][k] = state.settings[k];
      }
    }
    state.settingsMode = state.activeProfile;
  } else {
    cur.hasSeparate = true;
    state.modeSettings[cur.id] = { ...state.settings };
    state.shared = {
      apps: cloneData(cur.apps || []),
      widgets: cloneData(cur.widgets || []),
      showSearch: cur.showSearch !== false,
      showWatch: cur.showWatch !== false,
    };
  }
  save();
}

/** Re-apply everything that depends on settings (after a mode swap or sync). */
function applyAllSettings() {
  lastMinute = '';
  applyWidgetsShown();
  applyToolbarVisibility();
  applyHeaderVisibility();
  applyDockControlsVisibility();
  applyTypeStyle();
  applyNight();
  refreshWeather();
  syncAdvanced();
}

function applyTypeStyle() {
  const st = state.settings, root = document.documentElement.style;
  const meta = currentWallpaperMeta();
  const effStyle = resolveEffectiveClockStyle(st.clockStyle, meta);
  document.body.classList.toggle('no-date', st.showDate === false);
  document.body.classList.toggle('clock-normal', effStyle.style === 'normal');
  document.body.classList.toggle('clock-depth-fallback', !!effStyle.fallback);
  root.setProperty('--clock-scale', st.clockScale / 100);
  root.setProperty('--clock-weight', st.clockWeight);
  root.setProperty('--wall-blur', st.wallBlur || 0);
  const ds = Math.max(0, Math.min(100, Number(st.depthStrength ?? 100)));
  root.setProperty('--depth-strength', String(effStyle.style === 'depth' ? ds / 100 : 0));
  setClock24(st.clock24); // widgets, weather and Notes follow the clock's 12/24-hour choice
  root.setProperty('--bar-scale', st.barScale / 100);
  document.body.classList.toggle('clock-mini', !!st.clockMini);
  applyClockColor();
  if (typeof updateArrows === 'function') requestAnimationFrame(updateArrows);
  if (typeof fitTopbar === 'function') requestAnimationFrame(fitTopbar);
}

/* ============================ state ============================ */

// Three preinstalled modes for fresh installations. They behave like normal user-manageable modes
// (renameable, customizable, and deletable). Legacy 'chill' metadata stays for existing installs.
const MODES = [
  {
    id: 'regular', name: 'Regular',
    collectionId: REGULAR_COLLECTION_ID,
    icon: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5"/></svg>',
    defaults: [
      ['YouTube', 'https://www.youtube.com/'],
      ['Netflix', 'https://www.netflix.com/'],
      ['Prime Video', 'https://www.primevideo.com/'],
      ['Spotify', 'https://open.spotify.com/'],
    ],
  },
  {
    id: 'work', name: 'Work',
    collectionId: WORK_COLLECTION_ID,
    icon: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18"/></g></svg>',
    defaults: [
      ['Gmail', 'https://mail.google.com/'],
      ['Calendar', 'https://calendar.google.com/'],
      ['GitHub', 'https://github.com/'],
      ['Notion', 'https://www.notion.so/'],
    ],
  },
  {
    id: 'gaming', name: 'Gaming',
    collectionId: GAMING_COLLECTION_ID,
    icon: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M6.5 9.5h11a3.5 3.5 0 0 1 3.4 4.3l-.9 3.6a2.3 2.3 0 0 1-3.9 1.1L14 16.5h-4l-2.1 2a2.3 2.3 0 0 1-3.9-1.1l-.9-3.6a3.5 3.5 0 0 1 3.4-4.3zM7.5 13h2M8.5 12v2M15.5 12.4h.01M17.2 13.7h.01"/></svg>',
    defaults: [
      ['Steam', 'https://store.steampowered.com/'],
      ['Discord', 'https://discord.com/app'],
      ['Twitch', 'https://www.twitch.tv/'],
      ['YouTube', 'https://www.youtube.com/'],
    ],
  },
];
const LEGACY_MODE_META = {
  chill: MODES[0],
};
const modeMeta = (id) => MODES.find((m) => m.id === id) || LEGACY_MODE_META[id];
const EXTRA_MODE_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>';

function freshState() {
  const defaultCols = makeDefaultCollectionsV12();
  const profiles = MODES.map((m) => ({
    id: m.id, name: m.name,
    apps: m.defaults.map(([name, url]) => ({ id: uid(), name, url, icon: null })),
    widgets: [],
    wallpaper: m.id === 'regular' ? 'lumina-alpine-night' : m.id === 'work' ? 'work-hermes-ginza' : 'gaming-crown-shadow',
    slideshow: makeDefaultSlideshow(m.collectionId, 'collection'),
  }));
  return {
    v: 2,
    settings: { ...DEFAULT_SETTINGS, minimalMode: false },
    activeProfile: 'regular',
    profiles,
    shared: {
      apps: cloneData(profiles[0].apps),
      widgets: [],
      showSearch: true,
      showWatch: true,
      slideshow: makeDefaultSlideshow(REGULAR_COLLECTION_ID, 'collection'),
    },
    wallCollections: defaultCols,
    prairieDefault: true, duskDefault: true, wxLocSet: true, v11Wallpapers: true,
    v12DefaultsInstalled: true, v12GamingQhdAdded: true, minimalModeMigrated: true,
  };
}

// Older versions had "Person 1 / Person 2" profiles: turn them into Chill / Work,
// keeping every app (anything from extra profiles goes into Work).
// Existing v2+ installations (including Chill/Work or user-renamed/deleted modes) are preserved untouched.
function migrate(st) {
  if (st.v >= 2 && Array.isArray(st.profiles) && st.profiles.length > 0) return st;
  const old = st.profiles || [];
  const chillApps = old[0]?.apps || [];
  const workApps = old.slice(1).flatMap((p) => p.apps || []);
  const activeIdx = Math.max(0, old.findIndex((p) => p.id === st.activeProfile));
  return {
    ...st,
    v: 2,
    activeProfile: activeIdx === 0 ? 'chill' : 'work',
    profiles: [
      { id: 'chill', name: 'Chill', apps: chillApps },
      { id: 'work', name: 'Work', apps: workApps },
    ],
  };
}

let state;
const iconCache = new Map(); // appId -> data URL
const inflight = new Set();

const profile = () => state.profiles.find((p) => p.id === state.activeProfile) || state.profiles[0];
const setup = () => (state.settings.splitModes ? profile() : state.shared);
const findApp = (id) => (setup().apps || []).find((a) => a.id === id);
const isIconReferenced = (id) => (state.shared?.apps || []).some((a) => a.id === id)
  || state.profiles.some((p) => (p.apps || []).some((a) => a.id === id));

let saveTimer = null;
let selfWrite = false;
// Storage full: say so once, instead of failing silently. Nothing already saved is removed.
store.onQuota(() => {
  uiAlert({ title: 'Storage is full', message: 'Chrome can’t save more to this extension. Your current settings and apps are kept. Remove a large wallpaper to free space, then try again.' });
});
function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  if (state?.settings?.splitModes && state.activeProfile) {
    state.modeSettings = state.modeSettings || {};
    state.modeSettings[state.activeProfile] = { ...state.settings };
    state.settingsMode = state.activeProfile;
  }
  selfWrite = true;
  store.set({ state }).finally(() => {
    setTimeout(() => (selfWrite = false), 50);
  });
}
function save() {
  stashClock();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 60);
}
addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave();
});

async function loadIcons(apps) {
  const keys = apps.filter((a) => a.icon?.kind === 'data' && !iconCache.has(a.id)).map((a) => 'icon:' + a.id);
  if (!keys.length) return;
  const got = await store.get(keys);
  for (const [k, v] of Object.entries(got)) {
    iconCache.set(k.slice(5), v);
    showIcon(k.slice(5), v);
  }
}
// Icons drawn before their image loaded (e.g. in an app folder) catch up here.
function showIcon(id, src) {
  document.querySelectorAll(`img[data-app-icon="${CSS.escape(id)}"]`).forEach((img) => { img.src = src; });
}

/* ============================ clock ============================ */

const dateEl = $('#dateText');
const clockEl = $('#clock');
let lastMinute = '';
let secSpan = null;   // the seconds part, when "Show seconds" is on (smaller, same baseline)
let hmSpan = null;    // the hours and minutes part
let lastSecond = '';
// One timer (this loop) drives the clock. It only touches the DOM when the minute, the second
// or the seconds setting changes, so nothing is redrawn on every tick.
function tick() {
  const now = new Date();
  setClock24(state.settings.clock24); // every time on the page follows the clock's 12/24-hour choice
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  if (!state.settings.clock24) h = h % 12 || 12;
  const hh = state.settings.clock24 ? String(h).padStart(2, '0') : String(h);
  const key = hh + ':' + m;
  const showSec = !!state.settings.clockSeconds;
  if (key !== lastMinute || (showSec && !secSpan) || (!showSec && secSpan)) {
    lastMinute = key;
    if (showSec) {
      if (!hmSpan || !secSpan) {
        clockEl.replaceChildren();
        hmSpan = Object.assign(document.createElement('span'), { className: 'clock-hm' });
        secSpan = Object.assign(document.createElement('span'), { className: 'clock-sec' });
        clockEl.append(hmSpan, secSpan);
      }
      hmSpan.textContent = `${hh}:${m}`;
    } else {
      hmSpan = secSpan = null;
      clockEl.textContent = `${hh}:${m}`;
    }
    dateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    applyTabIdentity();
    lastSecond = '';
    if (typeof fitTopbar === 'function') requestAnimationFrame(fitTopbar);
  }
  if (showSec && s !== lastSecond) {
    lastSecond = s;
    secSpan.textContent = ':' + s;
  }
  setTimeout(tick, 1000 - now.getMilliseconds() + 5);
}

/* Tab title and icon: the new tab's name in the tab strip. Set in Settings → About → Tab. */
const TAB_ICON_DEFAULT = 'assets/icon32.png';
function applyTabIdentity() {
  const title = (state?.settings?.tabTitle || '').trim() || PRODUCT_NAME;
  if (document.title !== title) document.title = title;
  const icon = state?.settings?.tabIcon || TAB_ICON_DEFAULT;
  let link = document.querySelector('link[rel="icon"]');
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.append(link); }
  if (link.getAttribute('href') !== icon) link.setAttribute('href', icon);
}

/** Shared icon picker popover used by both mode icons and the tab icon. */
function openIconPopover({ anchor, popClass = '', ariaLabel, selected = null, onPick, actions = [] }) {
  const existing = document.querySelector('.mode-icon-pop');
  const sameAnchor = existing && existing._anchor === anchor;
  existing?._close?.();
  if (sameAnchor) return;
  const pop = document.createElement('div');
  pop.className = `mode-icon-pop mode-icon-pop-wide ${popClass}`.trim();
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', ariaLabel);
  pop._anchor = anchor;
  const grid = iconGridPanel({ selected, onPick: (key) => { pop._close?.(); onPick(key); } });
  const bar = document.createElement('div');
  bar.className = 'mode-icon-actions';
  for (const act of actions) bar.append(act(() => pop._close?.()));
  pop.append(grid, bar);
  document.body.append(pop);
  placePopover(pop, anchor);
}

function makeUploadAction(onFile) {
  return (close) => {
    const wrap = document.createDocumentFragment();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mode-icon-up';
    btn.textContent = 'Use your own picture';
    const file = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
    btn.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files[0];
      file.value = '';
      if (!f) return;
      try { const dataUrl = await modeIconFromFile(f); close(); onFile(dataUrl); }
      catch (e) { btn.textContent = e.message; }
    });
    wrap.append(btn, file);
    return wrap;
  };
}

/** Pick the tab icon: the default, one of the mode icons, or your own picture (kept small). */
function openTabIconPicker(anchor) {
  // A library icon is drawn to a 64px data URL, so the tab shows the same icon as the picker.
  const choose = (src) => { state.settings.tabIcon = src; save(); applyTabIdentity(); settingsUI.refresh(); };
  openIconPopover({
    anchor,
    popClass: 'tab-icon-pop',
    ariaLabel: 'Choose a tab icon',
    onPick: (key) => choose(svgDataUrl(libIconSvg(key))),
    actions: [
      makeUploadAction(choose),
      (close) => {
        const def = document.createElement('button');
        def.type = 'button'; def.className = 'mode-icon-up'; def.textContent = 'Use the default icon';
        def.addEventListener('click', () => { close(); choose(null); });
        return def;
      },
    ],
  });
}
function svgDataUrl(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('width="15" height="15"', 'width="64" height="64"').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
}

/* ============================ top bar ============================ */

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dockStack = $('#dockStack');

function moveThumb(animate = true) {
  const nav = $('#profiles');
  const thumb = nav.querySelector('.pill-thumb');
  const active = nav.querySelector('button[aria-pressed="true"]');
  if (!thumb || !active) return;
  nav.classList.toggle('no-anim', !animate);
  const from = { x: thumb._x ?? active.offsetLeft, w: thumb._w ?? active.offsetWidth };
  const to = { x: active.offsetLeft, w: active.offsetWidth };
  thumb.style.width = to.w + 'px';
  thumb.style.transform = `translateX(${to.x}px)`;
  thumb._x = to.x; thumb._w = to.w;
  if (!animate) { requestAnimationFrame(() => nav.classList.remove('no-anim')); return; }
  if (reducedMotion() || (from.x === to.x && from.w === to.w)) return;
  // Jelly: the thumb stretches across to the new mode, then its trailing edge catches up with a little bounce.
  const left = Math.min(from.x, to.x), span = Math.max(from.x + from.w, to.x + to.w) - left;
  thumb.getAnimations().forEach((an) => an.cancel());
  thumb.animate([
    { transform: `translateX(${from.x}px)`, width: from.w + 'px' },
    { transform: `translateX(${to.x > from.x ? from.x : left}px)`, width: span + 'px', offset: 0.45 },
    { transform: `translateX(${to.x}px)`, width: to.w + 'px' },
  ], { duration: 520, easing: 'cubic-bezier(.3, 1.25, .5, 1)' });
  active.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 380, delay: 120, easing: 'cubic-bezier(.3,1.4,.5,1)' });
}

const modesOn = () => state.settings.modesOn !== false;
const otherModes = () => (modesOn() && state.settings.splitModes
  ? state.profiles.filter((p) => p.id !== state.activeProfile).map((p) => ({ id: p.id, name: p.name }))
  : []);
// Search bar and Keep watching visibility follow Separate setups (shared when off, per mode when on).
const searchShown = () => setup().showSearch !== false;
const watchShown = () => setup().showWatch !== false;

/** A small popover to pick a mode's icon: presets, or your own picture. */
function openModeIconPicker(p, anchor) {
  const apply = (val) => {
    if (val === null) delete p.icon; else p.icon = val;
    save(); renderProfiles(); renderModeList();
  };
  openIconPopover({
    anchor,
    ariaLabel: 'Choose an icon',
    selected: p.icon,
    onPick: apply,
    actions: [
      makeUploadAction(apply),
      (close) => {
        const reset = document.createElement('button');
        reset.type = 'button'; reset.className = 'mode-icon-up'; reset.textContent = 'Reset to default';
        reset.addEventListener('click', () => { close(); apply(null); });
        return reset;
      },
    ],
  });
}

/** Position a popover near its anchor, flipping above/below and aligning horizontally inside the viewport.
    Closes on outside click or Escape (returning focus to the anchor). */
function placePopover(pop, anchor) {
  const m = 8, gap = 6;
  const position = () => {
    if (!pop.isConnected) return;
    const r = anchor.getBoundingClientRect();
    const spaceBelow = Math.max(0, innerHeight - r.bottom - gap - m);
    const spaceAbove = Math.max(0, r.top - gap - m);
    const above = spaceBelow < 260 && spaceAbove > spaceBelow;
    const availH = Math.max(160, above ? spaceAbove : spaceBelow);
    pop.style.maxHeight = Math.min(400, availH) + 'px';
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const preferRight = r.left + w > innerWidth - m && r.right - w >= m;
    const left = Math.max(m, Math.min(preferRight ? r.right - w : r.left, innerWidth - w - m));
    const rawTop = above ? r.top - gap - h : r.bottom + gap;
    const top = Math.max(m, Math.min(rawTop, innerHeight - h - m));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    pop.style.transformOrigin = `${preferRight ? 'right' : 'left'} ${above ? 'bottom' : 'top'}`;
  };
  const close = ({ restoreFocus = false } = {}) => {
    if (!pop.isConnected) return;
    pop.remove();
    document.removeEventListener('pointerdown', away, true);
    document.removeEventListener('keydown', onKey, true);
    removeEventListener('resize', position);
    if (restoreFocus && anchor.isConnected) anchor.focus({ preventScroll: true });
  };
  const away = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close({ restoreFocus: true }); }
  };
  pop._close = close;
  position();
  setTimeout(() => {
    if (!pop.isConnected) return;
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', onKey, true);
    addEventListener('resize', position);
  }, 0);
  pop.querySelector('.icon-search')?.focus({ preventScroll: true });
}

function renderProfiles() {
  const nav = $('#profiles');
  nav.hidden = !modesOn();
  nav.innerHTML = '<span class="pill-thumb" aria-hidden="true"></span>';
  for (const p of state.profiles) {
    const b = document.createElement('button');
    b.innerHTML = modeIconHtml(p) + '<span></span>';
    b.querySelector('span').textContent = p.name;
    b.title = `${p.name} mode`;
    b.dataset.mode = p.id;
    b.setAttribute('aria-pressed', String(p.id === state.activeProfile));
    b.addEventListener('click', () => {
      // Small window: the switch is one round button; tapping it opens the full switch first.
      if (document.body.classList.contains('tb-compact') && !nav.classList.contains('open')) {
        nav.classList.add('open');
        moveThumb(false);
        return;
      }
      nav.classList.remove('open');
      switchMode(p.id);
      requestAnimationFrame(() => moveThumb(false));
    });
    nav.append(b);
  }
  moveThumb(false);
  document.fonts?.ready.then(() => { moveThumb(false); fitTopbar(); }); // widths settle once Inter loads
  fitTopbar();
}

// The top bar keeps its height at any size, giving things up as the window narrows:
// 1. the mode switch shrinks to one round button (tap to open it),
// 2. the small clock drops the date,
// 3. the night button goes, then 4. the widgets button, and the small clock moves to the right end.
// The small clock stays centred until then.
const TB_CLASSES = ['tb-compact', 'tb-no-date', 'tb-no-night', 'tb-no-widgets', 'tb-clock-right'];
function fitTopbar() {
  const body = document.body, nav = $('#profiles'), time = $('.time');
  if (!state || !time) return;
  nav.classList.remove('open');
  body.classList.remove(...TB_CLASSES);
  const W = innerWidth, pad = 26, room = 16, btn = 44, btnGap = 10;
  const mini = body.classList.contains('clock-mini');
  const navOn = !nav.hidden;
  const fullNav = navOn ? nav.offsetWidth : 0;
  body.classList.add('tb-compact');
  const smallNav = navOn ? nav.offsetWidth : 0;
  body.classList.remove('tb-compact');
  // the small clock's width with and without the date
  const span = (els) => {
    const rs = els.filter((e) => e && e.offsetParent !== null).map((e) => e.getBoundingClientRect());
    return rs.length ? Math.max(...rs.map((x) => x.right)) - Math.min(...rs.map((x) => x.left)) : 0;
  };
  const withDate = mini ? span([...time.children]) : 0;
  const timeOnly = mini ? span([clockEl]) : 0;
  const levels = mini
    ? [[], ['tb-compact'], ['tb-compact', 'tb-no-date'], ['tb-compact', 'tb-no-date', 'tb-no-night'],
      ['tb-compact', 'tb-no-date', 'tb-no-night', 'tb-no-widgets', 'tb-clock-right']]
    : [[], ['tb-compact'], ['tb-compact', 'tb-no-night'], ['tb-compact', 'tb-no-night', 'tb-no-widgets']];
  const fits = (lv) => {
    const left = lv.includes('tb-compact') ? smallNav : fullNav;
    const nBtn = (lv.includes('tb-no-night') ? 0 : 1) + (lv.includes('tb-no-widgets') ? 0 : 1);
    const right = nBtn ? nBtn * btn + (nBtn - 1) * btnGap : 0;
    if (!mini) return pad + left + room + right + pad <= W;
    const cw = lv.includes('tb-no-date') ? timeOnly : withDate;
    if (lv.includes('tb-clock-right')) return true;
    return W / 2 - cw / 2 >= pad + left + room && W / 2 + cw / 2 <= W - pad - right - room;
  };
  const pick = levels.find(fits) || levels[levels.length - 1];
  body.classList.add(...pick);
  moveThumb(false);
}
addEventListener('resize', () => fitTopbar());
document.addEventListener('pointerdown', (e) => {
  const nav = $('#profiles');
  if (nav.classList.contains('open') && !nav.contains(e.target)) nav.classList.remove('open');
  const bar = $('.topbar');
  if (!bar) return;
  if (e.pointerType === 'touch' && state?.settings?.headerVisibility === 'hover' && bar.contains(e.target)) {
    bar.classList.add('touch-open');
  } else if (!bar.contains(e.target)) {
    bar.classList.remove('touch-open');
  }
});

let switching = false;
let switchTurn = 0;
let booted = false;   // no entrance animations on first paint

/** Animate the bar from its old width to its new natural width (FLIP). */
function glideDockWidth(fromW) {
  dock.style.width = '';
  const toW = dock.getBoundingClientRect().width;
  if (Math.abs(toW - fromW) < 1) return;
  dock.style.width = fromW + 'px';
  dock.getBoundingClientRect();     // commit the starting width
  dock.classList.add('gliding');
  dock.style.width = toW + 'px';
  clearTimeout(glideDockWidth.t);
  glideDockWidth.t = setTimeout(() => {
    dock.classList.remove('gliding');
    dock.style.width = '';
    updateArrows();
  }, 520);
}
async function switchMode(id) {
  if (id === state.activeProfile || switching) return;
  switching = true;
  setDrawer(false);
  const prev = state.activeProfile;
  stashClock();
  state.activeProfile = id;
  if (state.settings.splitModes) swapSettings(state, prev, id);
  loadClock();
  document.body.dataset.mode = id;
  for (const b of $('#profiles').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.mode === id));
  moveThumb(true);
  save();
  // Order: everything fades out, the new wallpaper starts blending in, then the apps
  // and widgets come back, and the clock (in the new mode's style) follows.
  const turn = ++switchTurn;
  document.body.classList.add('clock-out');
  const fromW = dock.getBoundingClientRect().width;
  dockStack.classList.add('mode-out');
  widgetLayer.classList.add('mode-out');
  await wait(220);
  lastMinute = '';
  applyTypeStyle();
  if (state.settings.splitModes) applyAllSettings();
  else applyDockControlsVisibility();
  applySearchOn();
  scheduleSlideshowTimer();
  let shown;
  const wallShown = new Promise((r) => { shown = r; });
  applyWallpaper(shown).catch(() => {}).finally(shown);
  await wallShown;
  widgets.reset();
  requestAnimationFrame(() => widgetLayer.classList.remove('mode-out'));
  await renderDock();
  await renderContinue();
  track.scrollLeft = 0;
  glideDockWidth(fromW);
  if (sdlg.open) settingsUI.refresh();
  syncAdvanced();
  requestAnimationFrame(() => dockStack.classList.remove('mode-out'));
  switching = false;
  await wait(250); // partway into the wallpaper blend
  if (turn === switchTurn) document.body.classList.remove('clock-out');
}

function applyWidgetsShown() {
  const on = state.settings.widgetsShown !== false;
  $('#widgetLayer').classList.toggle('hidden-widgets', !on);
  const b = $('#widgetsBtn');
  b.setAttribute('aria-pressed', String(on));
  b.title = on ? 'Hide widgets' : 'Show widgets';
  b.setAttribute('aria-label', b.title);
}

/* Minimal top bar: each control has its own switch in Settings → Toolbar. A hidden control is
   taken out of the flow (display: none), so the rest of the bar stays aligned. Settings stays
   reachable with Ctrl+, even when its button is hidden. */
const TOOLBAR_CONTROLS = [
  ['showSettingsBtn', '#settingsBtn'],
  ['showAddBtn', '#addBtn'],
  ['showNightBtn', '#nightBtn'],
  ['showWidgetsBtn', '#widgetsBtn'],
];
function applyHeaderVisibility() {
  const hover = state.settings.headerVisibility === 'hover';
  document.body.classList.toggle('tb-hover', hover);
  if (!hover) $('.topbar')?.classList.remove('touch-open');
}
const DOCK_HOVER_DELAY_MS = 250;
const DOCK_HIDE_DELAY_MS = 1000;
let dockEdgeBound = false;
const dockCtrl = {
  timer: null,
  epoch: 0,
  cancel() {
    this.epoch++;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
  },
  isActiveRegion() {
    const fixed = $('#dockFixed');
    const zone = $('#dockEdgeZone');
    if (fixed?.matches(':hover') || zone?.matches(':hover') || fixed?.matches(':focus-within')) return true;
    if (sdlg?.open || addSheet?.open) return true;
    if (document.querySelector('.wall-src-pop, .g-select-menu, .mode-icon-pop')) return true;
    return false;
  },
  setRevealed(on) {
    const fixed = $('#dockFixed');
    if (fixed) fixed.classList.toggle('revealed', !!on);
  },
  sync({ immediate = false } = {}) {
    if (!state || state.settings.dockControlsVisibility !== 'hover') {
      this.cancel();
      this.setRevealed(false);
      return;
    }
    const fixed = $('#dockFixed');
    const isOpen = !!fixed?.classList.contains('revealed');
    if (this.isActiveRegion()) {
      this.cancel();
      if (isOpen) return;
      if (immediate) { this.setRevealed(true); return; }
      const token = ++this.epoch;
      this.timer = setTimeout(() => {
        if (token !== this.epoch) return;
        this.timer = null;
        if (state?.settings?.dockControlsVisibility === 'hover' && this.isActiveRegion()) {
          this.setRevealed(true);
        }
      }, DOCK_HOVER_DELAY_MS);
    } else {
      this.cancel();
      if (!isOpen) return;
      if (immediate) { this.setRevealed(false); return; }
      const token = ++this.epoch;
      this.timer = setTimeout(() => {
        if (token !== this.epoch) return;
        this.timer = null;
        if (state?.settings?.dockControlsVisibility === 'hover' && !this.isActiveRegion()) {
          this.setRevealed(false);
        }
      }, DOCK_HIDE_DELAY_MS);
    }
  },
};
function bindDockEdgeControls() {
  if (dockEdgeBound) return;
  const fixed = $('#dockFixed');
  const zone = $('#dockEdgeZone');
  if (!fixed || !zone) return;
  dockEdgeBound = true;
  const onEnter = (e) => {
    if (state?.settings?.dockControlsVisibility !== 'hover') return;
    dockCtrl.sync({ immediate: e?.pointerType === 'touch' });
  };
  const onLeave = () => {
    if (state?.settings?.dockControlsVisibility !== 'hover') return;
    dockCtrl.sync();
  };
  zone.addEventListener('pointerenter', onEnter);
  zone.addEventListener('pointerleave', onLeave);
  fixed.addEventListener('pointerenter', onEnter);
  fixed.addEventListener('pointerleave', onLeave);
  fixed.addEventListener('focusin', () => {
    if (state?.settings?.dockControlsVisibility !== 'hover') return;
    dockCtrl.sync({ immediate: true });
  });
  fixed.addEventListener('focusout', () => {
    if (state?.settings?.dockControlsVisibility !== 'hover') return;
    setTimeout(() => dockCtrl.sync(), 30);
  });
  document.addEventListener('pointerleave', () => {
    if (state?.settings?.dockControlsVisibility === 'hover') dockCtrl.sync();
    $('.topbar')?.classList.remove('touch-open');
  });
  sdlg?.addEventListener('close', () => dockCtrl.sync());
  addSheet?.addEventListener('close', () => dockCtrl.sync());
  const topbar = $('.topbar');
  topbar?.addEventListener('pointerleave', () => topbar.classList.remove('touch-open'));
}
function applyDockControlsVisibility() {
  bindDockEdgeControls();
  const hover = state.settings.dockControlsVisibility === 'hover';
  document.body.classList.toggle('dock-ctrl-hover', hover);
  dockCtrl.cancel();
  if (!hover) {
    dockCtrl.setRevealed(false);
  } else {
    dockCtrl.setRevealed(dockCtrl.isActiveRegion());
  }
}
function applyToolbarVisibility() {
  for (const [key, sel] of TOOLBAR_CONTROLS) {
    const el = $(sel);
    const on = state.settings[key] !== false;
    el.hidden = !on;
    el.classList.toggle('tb-hidden', !on);
  }
  if (typeof fitTopbar === 'function') requestAnimationFrame(fitTopbar);
}

/* Quick Hide: Ctrl+Shift+H (Cmd+Shift+H on Mac) toggles every widget off and on again.
   It only flips widgetsShown, so each widget keeps its position and settings. */
function toggleWidgetsQuick() {
  state.settings.widgetsShown = state.settings.widgetsShown === false;
  applyWidgetsShown();
  save();
}
document.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod || e.altKey) return;
  const typing = e.target.matches?.('input, textarea, [contenteditable="true"]');
  if (typing) return;
  if (e.shiftKey && (e.key === 'H' || e.key === 'h')) {
    e.preventDefault();
    toggleWidgetsQuick();
  } else if (!e.shiftKey && e.key === ',') {
    e.preventDefault();
    if (sdlg.open) closeSettings(); else openSettings();
  }
});
$('#widgetsBtn').addEventListener('click', () => {
  state.settings.widgetsShown = state.settings.widgetsShown === false;
  applyWidgetsShown();
  save();
});

function applyNight() {
  document.body.classList.toggle('night', !!state.settings.night);
  $('#nightBtn').setAttribute('aria-pressed', String(!!state.settings.night));
}
$('#nightBtn').addEventListener('click', () => {
  state.settings.night = !state.settings.night;
  applyNight();
  save();
});

/* ============================ dock ============================ */

const track = $('#track');
const dock = $('#dock');
const tip = $('#tip');

function iconSrc(app) {
  if (app.builtin === 'notes') return NOTES_ICON;
  if (!app.icon) return iconCache.get(app.id) || letterTile(app.name);
  if (app.icon.kind === 'remote') return app.icon.url;
  return iconCache.get(app.id) || letterTile(app.name);
}

function tileFor(app) {
  const a = document.createElement('a');
  a.className = 'tile';
  a.href = app.url;
  if (state.settings.appsNewTab && !app.builtin) { a.target = '_blank'; a.rel = 'noopener'; }
  a.dataset.id = app.id;
  a.setAttribute('role', 'listitem');
  a.setAttribute('aria-label', app.name);
  a.draggable = true;
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  if (app.icon?.kind === 'remote') img.referrerPolicy = 'strict-origin-when-cross-origin';
  img.src = iconSrc(app);
  img.addEventListener('error', () => {
    // Brandfetch hotlink failed (blocked / removed) → fall back to the site's own icon.
    if (app.icon?.kind === 'remote') {
      app.icon = null;
      app.bfMissAt = Date.now();
      img.src = letterTile(app.name);
      queueIcon(app, { skipBrandfetch: true });
    }
  }, { once: false });
  a.append(img);
  if (!app.icon || inflight.has(app.id)) a.classList.add('loading');
  return a;
}

const drawerEl = $('#drawer');
const drawerGrid = $('#drawerGrid');

function drawerButton() {
  const b = document.createElement('button');
  b.className = 'tile util drawer-btn';
  b.id = 'drawerBtn';
  b.setAttribute('aria-label', 'All apps');
  b.setAttribute('aria-expanded', String(dock.classList.contains('open')));
  b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M6 15l6-6 6 6"/></svg>';
  b.addEventListener('click', () => setDrawer(!dock.classList.contains('open')));
  return b;
}

function setDrawer(open, { focus = false } = {}) {
  if (open && state.settings.barStyle !== 'drawer') open = false;
  dock.classList.toggle('open', open);
  drawerEl.inert = !open;
  $('#drawerBtn')?.setAttribute('aria-expanded', String(open));
  hideTip();
  if (open && focus) setTimeout(() => drawerGrid.querySelector('.tile')?.focus(), 60);
}

function renderDrawer(apps) {
  drawerGrid.innerHTML = '';
  $('#drawerTitle').textContent = `${profile().name} apps`;
  $('#drawerCount').textContent = `${apps.length} app${apps.length === 1 ? '' : 's'}`;
  for (const app of apps) {
    const item = document.createElement('div');
    item.className = 'drawer-item';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = app.name;
    item.append(tileFor(app), name);
    drawerGrid.append(item);
  }
}

function needsIcon(app) {
  if (!app.icon) return true;
  const src = app.icon.source;
  if (src === 'custom') return false;
  const stale = app.icon.kind === 'data' && Date.now() - (app.icon.at || 0) > ICON_TTL;
  const oldPipeline = (app.icon.pv || 1) < ICON_PIPELINE;
  // Try Brandfetch once for icons found before a client ID was set.
  // (App Store and site app icons still win, so those don't need it).
  const upgrade = state.settings.brandfetchId && !['brandfetch', 'appstore', 'touch', 'maskable'].includes(src) && !app.bfTriedAt;
  return stale || oldPipeline || upgrade;
}

// Ids of apps kept in a folder widget in this mode: they're shown there, not on the bar.
// App folders hold shortcuts: every app stays on the bar.
const barApps = () => setup().apps || (setup().apps = []);

async function renderDock() {
  const apps = barApps();
  const { barStyle, barCount } = state.settings;
  const drawerMode = barStyle === 'drawer';
  await loadIcons(apps);

  const animate = booted && !switching;
  const fromW = dock.getBoundingClientRect().width;
  const tiles = () => [...track.children, searchEl, continueEl];
  const tileKey = (el) => el.dataset.id || el.id || el.className;
  const before = animate ? measure(tiles(), tileKey) : null;

  dock.classList.toggle('style-drawer', drawerMode);
  dock.style.setProperty('--count', barCount);
  track.innerHTML = '';
  if (!apps.length) {
    const e = document.createElement('div');
    e.className = 'empty';
    e.innerHTML = 'No apps yet. Press <b>+</b> to add some';
    track.append(e);
  }
  for (const app of drawerMode ? apps.slice(0, barCount) : apps) track.append(tileFor(app));
  if (drawerMode) {
    if (apps.length) track.append(drawerButton());
    renderDrawer(apps);
  } else {
    drawerGrid.innerHTML = '';
    setDrawer(false);
  }
  if (!apps.length) setDrawer(false);
  updateArrows();
  if (animate) {
    glideDockWidth(fromW);
    play(before, tiles(), { key: tileKey });
  }
  for (const app of apps) if (needsIcon(app)) queueIcon(app);
}

function refreshTile(app) {
  dock.querySelectorAll(`.tile[data-id="${app.id}"]`).forEach((old) => old.replaceWith(tileFor(app)));
}

/* ---------- icon queue (3 at a time) ---------- */

const queue = [];
let running = 0;
function queueIcon(app, opts = {}) {
  if (inflight.has(app.id)) return;
  inflight.add(app.id);
  dock.querySelectorAll(`.tile[data-id="${app.id}"]`).forEach((t) => t.classList.add('loading'));
  queue.push([app, opts]);
  pump();
}
function pump() {
  while (running < 3 && queue.length) {
    const [app, opts] = queue.shift();
    running++;
    fetchIconFor(app, opts).finally(() => { running--; inflight.delete(app.id); refreshTile(app); pump(); });
  }
}
async function fetchIconFor(app, { skipBrandfetch = false } = {}) {
  const bf = state.settings.brandfetchId;
  const recentMiss = app.bfMissAt && Date.now() - app.bfMissAt < ICON_TTL;
  if (bf) app.bfTriedAt = Date.now();
  try {
    const res = await resolveIcon(app.url, { brandfetchId: bf, skipBrandfetch: skipBrandfetch || recentMiss, name: app.name });
    await applyIcon(app, res);
  } catch (err) {
    note('icon lookup failed for', app.url, err); // it keeps its current icon
  }
}

async function applyIcon(app, res) {
  if (res.kind === 'remote') {
    app.icon = { kind: 'remote', url: res.url, source: res.source, at: Date.now(), pv: ICON_PIPELINE };
    delete app.iconFit;
    iconCache.delete(app.id);
    await store.remove(['icon:' + app.id, 'iconorig:' + app.id]);
  } else {
    app.icon = { kind: 'data', source: res.source, at: Date.now(), pv: ICON_PIPELINE };
    iconCache.set(app.id, res.dataUrl);
    showIcon(app.id, res.dataUrl);
    const writes = { ['icon:' + app.id]: res.dataUrl };
    if (res.source === 'custom' && res.originalDataUrl) {
      writes['iconorig:' + app.id] = res.originalDataUrl;
      app.icon.hasOriginal = true;
      app.iconFit = normalizeIconFit(res.fit || app.iconFit || DEFAULT_ICON_FIT);
    } else if (res.source !== 'custom') {
      delete app.iconFit;
      await store.remove('iconorig:' + app.id).catch(() => {});
    }
    await store.set(writes);
  }
  if (res.source === 'brandfetch') delete app.bfMissAt;
  // Keep popular-pick cache synchronized with dock resolutions so both surfaces match.
  const host = hostOf(app.url);
  if (host && res.source !== 'custom' && res.source !== 'letter' && popIcons) {
    const icon = res.kind === 'remote'
      ? { kind: 'remote', url: res.url, source: res.source }
      : { kind: 'data', dataUrl: res.dataUrl, source: res.source };
    popIcons[host] = { at: Date.now(), pv: ICON_PIPELINE, icon };
    savePopIcons();
  }
  save();
}

/* ---------- carousel scrolling ---------- */

function updateArrows() {
  const max = track.scrollWidth - track.clientWidth;
  dock.classList.toggle('overflow-l', track.scrollLeft > 4);
  dock.classList.toggle('overflow-r', track.scrollLeft < max - 4);
}
track.addEventListener('scroll', updateArrows, { passive: true });
if (typeof ResizeObserver === 'function') new ResizeObserver(updateArrows).observe(track);
window.addEventListener('resize', () => { updateArrows(); hideTip(); });
const page = () => Math.max(track.clientWidth * 0.8, 120);
$('#arrowL').addEventListener('click', () => track.scrollBy({ left: -page() }));
$('#arrowR').addEventListener('click', () => track.scrollBy({ left: page() }));
track.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && track.scrollWidth > track.clientWidth) {
    e.preventDefault();
    track.scrollBy({ left: e.deltaY, behavior: 'auto' });
  }
}, { passive: false });

/* ---------- name tooltip ---------- */

function showTip(tile) {
  const app = findApp(tile.dataset.id);
  const label = app ? app.name : tile.getAttribute('aria-label');
  if (!label) return;
  tip.textContent = label;
  const r = tile.getBoundingClientRect();
  const wrap = tip.parentElement.getBoundingClientRect();
  const bar = dock.getBoundingClientRect();
  tip.style.left = (r.left + r.width / 2 - wrap.left) + 'px';
  tip.style.bottom = (wrap.bottom - bar.top + 12) + 'px';
  tip.classList.add('show');
}
const hideTip = () => tip.classList.remove('show');
const barTile = (el) => { const t = el.closest?.('.tile'); return t && !t.closest('.drawer') && !dock.classList.contains('open') ? t : null; };
dock.addEventListener('pointerover', (e) => { const t = barTile(e.target); if (t) showTip(t); else if (e.target.closest('.drawer')) hideTip(); });
dock.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !dock.contains(e.relatedTarget.closest?.('.tile'))) hideTip(); });
dock.addEventListener('focusin', (e) => {
  const t = e.target.closest('.tile');
  if (!t) return;
  if (barTile(t)) showTip(t); else hideTip();
  t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
dock.addEventListener('focusout', hideTip);

document.addEventListener('pointerdown', (e) => {
  if (!dock.classList.contains('open')) return;
  if (dock.contains(e.target) || $('#menu').contains(e.target) || document.querySelector('dialog[open]')) return;
  setDrawer(false);
});

/* ---------- keyboard: TV-style left/right ---------- */

function allTiles() { return [...dock.querySelectorAll('.tile')].filter((t) => !t.closest('[inert]')); }
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || !$('#menu').hidden || !$('#engineOverlay').hidden) return;
  if (e.target.matches('input, textarea')) return;
  const open = dock.classList.contains('open');
  if (e.key === 'Escape' && open) { setDrawer(false); $('#drawerBtn')?.focus(); return; }
  if (e.key === 'ArrowUp' && state.settings.barStyle === 'drawer' && !open && dock.contains(document.activeElement)) {
    e.preventDefault(); setDrawer(true, { focus: true }); return;
  }
  const tiles = allTiles();
  const i = tiles.indexOf(document.activeElement);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const next = i < 0 ? (step > 0 ? 0 : tiles.length - 1) : Math.min(tiles.length - 1, Math.max(0, i + step));
    tiles[next]?.focus();
  } else if (e.key === 'Delete' && i >= 0 && tiles[i].dataset.id) {
    openEditor(findApp(tiles[i].dataset.id));
  }
});

/* ---------- drag to reorder ---------- */

let dragId = null;
const clearDropMarks = () => dock.querySelectorAll('.drop-before,.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
dock.addEventListener('dragstart', (e) => {
  const t = e.target.closest('.tile[data-id]');
  if (!t) return;
  dragId = t.dataset.id;
  t.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/uri-list', t.href);
  e.dataTransfer.setData('application/x-app-id', dragId); // lets an app folder widget take it
  hideTip();
});
dock.addEventListener('dragover', (e) => {
  if (!dragId) return;
  const t = e.target.closest('.tile[data-id]');
  e.preventDefault();
  clearDropMarks();
  if (t && t.dataset.id !== dragId) {
    const r = t.getBoundingClientRect();
    t.classList.add(e.clientX < r.left + r.width / 2 ? 'drop-before' : 'drop-after');
  }
  // auto-scroll the bar near its edges
  if (track.contains(e.target)) {
    const tr = track.getBoundingClientRect();
    if (e.clientX < tr.left + 40) track.scrollLeft -= 12;
    else if (e.clientX > tr.right - 40) track.scrollLeft += 12;
  }
});
dock.addEventListener('drop', (e) => {
  if (!dragId) return;
  e.preventDefault();
  const t = dock.querySelector('.drop-before,.drop-after');
  if (t) {
    const apps = barApps();
    const from = apps.findIndex((a) => a.id === dragId);
    const [moved] = apps.splice(from, 1);
    let to = apps.findIndex((a) => a.id === t.dataset.id);
    if (t.classList.contains('drop-after')) to++;
    apps.splice(to, 0, moved);
    save();
    renderDock();
  }
});
dock.addEventListener('dragend', () => {
  dragId = null;
  dock.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging'));
  clearDropMarks();
});

/* ============================ context menu ============================ */

const menu = $('#menu');
const DOCK_MENU_HTML = menu.innerHTML;
let menuApp = null;
dock.addEventListener('contextmenu', (e) => {
  const t = e.target.closest('.tile[data-id]');
  if (!t) return;
  e.preventDefault();
  menu.innerHTML = DOCK_MENU_HTML;
  menuApp = findApp(t.dataset.id);
  if (!menuApp) return;
  const apps = barApps();
  const idx = apps.indexOf(menuApp);
  menu.querySelector('[data-act="left"]').disabled = idx <= 0;
  menu.querySelector('[data-act="right"]').disabled = idx === apps.length - 1;
  const swapSlot = menu.querySelector('[data-act="swap-mode"]');
  const moveBtn = moveModeMenuItem(otherModes());
  if (moveBtn) swapSlot.replaceWith(moveBtn);
  else swapSlot.remove();
  menu.hidden = false;
  const { innerWidth: W, innerHeight: H } = window;
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(e.clientX, W - mw - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(e.clientY - mh, H - mh - 8)) + 'px';
  menu.querySelector('button:not(:disabled)').focus();
  hideTip();
});
const closeMenu = () => { menu.hidden = true; };
document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) closeMenu(); });
window.addEventListener('blur', closeMenu);
menu.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  const act = btn?.dataset.act;
  if (!act || !menuApp) return;
  if (act === 'move-to') {
    showMoveModeMenu(menu, otherModes());
    return;
  }
  closeMenu();
  const apps = barApps();
  const i = apps.indexOf(menuApp);
  switch (act) {
    case 'open-new': window.open(menuApp.url, '_blank', 'noopener'); break;
    case 'edit': openEditor(menuApp); break;
    case 'refetch':
      if (menuApp.icon?.source === 'custom') menuApp.icon = null;
      delete menuApp.bfMissAt;
      queueIcon(menuApp);
      break;
    case 'left': case 'right': {
      // Swap with the neighbour on the bar (skipping apps tucked in folders).
      const shown = barApps();
      const k = shown.indexOf(menuApp) + (act === 'left' ? -1 : 1);
      const j = apps.indexOf(shown[k]);
      if (j < 0) break;
      [apps[i], apps[j]] = [apps[j], apps[i]];
      save(); await renderDock();
      dock.querySelector(`.tile[data-id="${menuApp.id}"]`)?.focus();
      break;
    }
    case 'mode':
      moveAppToMode(menuApp, btn.dataset.mode);
      break;
    case 'remove': removeApp(menuApp); break;
  }
});

function moveAppToMode(app, modeId) {
  if (!state.settings.splitModes) return;
  const target = state.profiles.find((p) => p.id === modeId);
  if (!target || target.id === state.activeProfile) return;
  const apps = barApps();
  const i = apps.indexOf(app);
  if (i < 0) return;
  apps.splice(i, 1);
  target.apps = target.apps || [];
  target.apps.push(app);
  save();
  renderDock();
}

async function removeApp(app) {
  const s = setup();
  s.apps = (s.apps || []).filter((a) => a !== app);
  if (!isIconReferenced(app.id)) {
    iconCache.delete(app.id);
    await store.remove(['icon:' + app.id, 'iconorig:' + app.id]);
  }
  save();
  renderDock();
}

/* ============================ add / edit dialog ============================ */

const dlg = $('#appDialog');
const f = {
  title: $('#appTitle'), url: $('#appUrl'), name: $('#appName'),
  prevIcon: $('#previewIcon'), prevName: $('#previewName'), prevSrc: $('#previewSrc'),
  err: $('#appError'), save: $('#appSave'), remove: $('#appRemove'),
  iconUrl: $('#iconUrl'), iconFile: $('#iconFile'), opts: $('.icon-opts'),
  fitPanel: $('#iconFitPanel'), fitAuto: $('#iconAutoFit'), fitMode: $('#iconFitMode'),
  fitScale: $('#iconFitScale'), fitScaleOut: $('#iconFitScaleOut'),
  fitX: $('#iconFitX'), fitXOut: $('#iconFitXOut'),
  fitY: $('#iconFitY'), fitYOut: $('#iconFitYOut'),
  fitReset: $('#iconFitReset'), fitNote: $('#iconFitNote'),
};
let draft = null;   // { app (existing or null), url, name, nameTouched, icon:{kind,url|dataUrl,source,originalDataUrl?,fit?}, fit }
let lookupSeq = 0;

function syncFitPanel() {
  const canFit = !!(draft?.icon?.source === 'custom' && draft?.icon?.originalDataUrl);
  if (!f.fitPanel) return;
  f.fitPanel.hidden = !canFit;
  if (!canFit) return;
  const fit = normalizeIconFit(draft.fit);
  draft.fit = fit;
  f.fitAuto.checked = !!fit.autoFit;
  f.fitMode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === fit.mode)));
  f.fitScale.value = String(fit.scale);
  f.fitScaleOut.textContent = `${fit.scale}%`;
  f.fitX.value = String(fit.x);
  f.fitXOut.textContent = `${fit.x}%`;
  f.fitY.value = String(fit.y);
  f.fitYOut.textContent = `${fit.y}%`;
  for (const r of [f.fitScale, f.fitX, f.fitY]) {
    r.style.setProperty('--fill', ((r.value - r.min) / (r.max - r.min)) * 100 + '%');
  }
  if (f.fitNote) {
    f.fitNote.textContent = draft.icon.trimmed
      ? `Detected ${Math.round((draft.icon.trimRatio || 0) * 100)}% transparent margin · original preserved.`
      : 'Original upload is preserved non-destructively.';
  }
}

let fitRenderSeq = 0;
async function rerenderDraftFit() {
  if (!draft?.icon?.originalDataUrl) return;
  const seq = ++fitRenderSeq;
  const fit = normalizeIconFit(draft.fit);
  draft.fit = fit;
  syncFitPanel();
  try {
    const out = await renderFittedIcon(draft.icon.originalDataUrl, fit);
    if (seq !== fitRenderSeq) return;
    draft.icon.dataUrl = out.dataUrl;
    draft.icon.trimmed = out.trimmed;
    draft.icon.trimRatio = out.trimRatio;
    draft.icon.fit = out.fit;
    setPreview();
    if (f.fitNote) {
      f.fitNote.textContent = out.trimmed
        ? `Detected ${Math.round((out.trimRatio || 0) * 100)}% transparent margin · original preserved.`
        : 'Original upload is preserved non-destructively.';
    }
  } catch { /* keep last preview */ }
}

function setPreview() {
  const img = draft.icon
    ? (draft.icon.kind === 'remote' ? draft.icon.url : draft.icon.dataUrl)
    : null;
  const spin = f.prevIcon.querySelector('.spinner');
  f.prevIcon.querySelectorAll('img').forEach((x) => x.remove());
  if (img) {
    const el = document.createElement('img');
    el.referrerPolicy = 'strict-origin-when-cross-origin';
    el.src = img;
    el.alt = '';
    f.prevIcon.prepend(el);
  }
  spin.hidden = !draft.busy;
  f.prevName.textContent = draft.name || (draft.url ? prettyName(draft.url) : 'New app');
  f.prevSrc.textContent = draft.busy ? 'Finding the best icon…'
    : draft.icon ? `Icon: ${SOURCE_LABEL[draft.icon.source] || draft.icon.source}`
      : 'Paste a link to find its icon';
  f.save.disabled = !!draft.busy || !f.url.value.trim();
  syncFitPanel();
}

function showError(msg) {
  f.err.textContent = msg || '';
  f.err.hidden = !msg;
}

async function openEditor(app = null) {
  const existingOrig = app?.icon?.source === 'custom'
    ? ((await store.get('iconorig:' + app.id).catch(() => ({})))['iconorig:' + app.id] || iconCache.get(app.id) || null)
    : null;
  draft = {
    app,
    url: app?.url || '',
    name: app?.name || '',
    nameTouched: !!app,
    icon: app ? (app.icon?.kind === 'remote' ? { ...app.icon } : app.icon ? { ...app.icon, dataUrl: iconCache.get(app.id), ...(existingOrig ? { originalDataUrl: existingOrig } : {}) } : null) : null,
    fit: normalizeIconFit(app?.iconFit || DEFAULT_ICON_FIT),
    busy: false,
  };
  f.title.textContent = app ? 'Edit app' : 'Add an app';
  f.save.textContent = app ? 'Save' : 'Add';
  f.remove.hidden = !app;
  f.url.value = draft.url;
  f.name.value = draft.name;
  f.iconUrl.value = '';
  f.opts.open = !!(app?.icon?.source === 'custom' && existingOrig);
  showError('');
  setPreview();
  dlg.showModal();
  (app ? f.name : f.url).focus();
}

async function lookup() {
  let url;
  try { url = normalizeUrl(f.url.value); } catch (e) { if (f.url.value.trim()) showError(e.message); return; }
  showError('');
  if (url === draft.url && draft.icon) return;
  draft.url = url;
  const seq = ++lookupSeq;
  draft.busy = true;
  draft.icon = null;
  if (!draft.nameTouched) { draft.name = prettyName(url); f.name.value = draft.name; }
  setPreview();
  const page = await scanPage(url);
  if (seq !== lookupSeq) return;
  if (!draft.nameTouched && page.name) { draft.name = page.name; f.name.value = page.name; }
  const res = await resolveIcon(url, { brandfetchId: state.settings.brandfetchId, page, name: draft.name });
  if (seq !== lookupSeq) return;
  draft.icon = res;
  draft.busy = false;
  setPreview();
}

let urlTimer;
f.url.addEventListener('input', () => {
  f.save.disabled = !!draft.busy || !f.url.value.trim();
  clearTimeout(urlTimer);
  urlTimer = setTimeout(lookup, 650);
});
f.url.addEventListener('blur', () => { clearTimeout(urlTimer); lookup(); });
f.url.addEventListener('paste', () => { clearTimeout(urlTimer); setTimeout(lookup, 0); });
f.name.addEventListener('input', () => { draft.nameTouched = true; draft.name = f.name.value.trim(); setPreview(); });

async function withBusy(fn) {
  draft.busy = true; setPreview(); showError('');
  const seq = ++lookupSeq;
  try {
    const res = await fn();
    if (seq === lookupSeq) draft.icon = res;
  } catch (e) {
    showError(e.message || 'That image could not be loaded');
  } finally {
    if (seq === lookupSeq) { draft.busy = false; setPreview(); }
  }
}
$('#iconUrlBtn').addEventListener('click', () => withBusy(() => iconFromImageUrl(f.iconUrl.value, draft.fit)));
f.iconUrl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#iconUrlBtn').click(); } });
f.iconFile.addEventListener('change', () => { const file = f.iconFile.files[0]; f.iconFile.value = ''; if (file) withBusy(() => iconFromFile(file, draft.fit)); });
f.fitAuto?.addEventListener('change', () => { if (!draft) return; draft.fit.autoFit = f.fitAuto.checked; rerenderDraftFit(); });
f.fitMode?.querySelectorAll('button').forEach((btn) => {
  btn.addEventListener('click', () => { if (!draft) return; draft.fit.mode = btn.dataset.mode === 'cover' ? 'cover' : 'contain'; rerenderDraftFit(); });
});
f.fitScale?.addEventListener('input', () => { if (!draft) return; draft.fit.scale = +f.fitScale.value; rerenderDraftFit(); });
f.fitX?.addEventListener('input', () => { if (!draft) return; draft.fit.x = +f.fitX.value; rerenderDraftFit(); });
f.fitY?.addEventListener('input', () => { if (!draft) return; draft.fit.y = +f.fitY.value; rerenderDraftFit(); });
f.fitReset?.addEventListener('click', () => { if (!draft) return; draft.fit = { ...DEFAULT_ICON_FIT }; rerenderDraftFit(); });
$('#iconAutoBtn').addEventListener('click', () => {
  let url;
  try { url = normalizeUrl(f.url.value); } catch (e) { showError(e.message); return; }
  draft.url = url;
  withBusy(() => resolveIcon(url, { brandfetchId: state.settings.brandfetchId, name: draft.name }));
});

$('#appCancel').addEventListener('click', () => { lookupSeq++; dlg.close(); });
f.remove.addEventListener('click', () => { if (draft.app) removeApp(draft.app); dlg.close(); });

$('#appForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  let url;
  try { url = normalizeUrl(f.url.value); } catch (err) { showError(err.message); return; }
  if (draft.busy) return;
  const name = (f.name.value.trim() || draft.name || prettyName(url)).slice(0, 28);
  const app = draft.app || { id: uid() };
  app.name = name;
  app.url = url;
  if (draft.icon && (draft.icon.kind === 'remote' || draft.icon.dataUrl)) {
    await applyIcon(app, draft.icon);
  } else {
    app.icon = null; // found in the background after saving
  }
  if (!draft.app) barApps().push(app);
  save();
  dlg.close();
  await renderDock();
  const tile = track.querySelector(`[data-id="${app.id}"]`);
  tile?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
});
/* ============================ + menu (apps / widgets) ============================ */

const addSheet = $('#addSheet');
const addSearchEl = $('#addSearch');
const addSearchClear = $('#addSearchClear');
let activeAppCat = 'all';
let addTab = 'apps';
let addQuery = '';

function syncAddSearchUi() {
  addSearchEl.value = addQuery;
  addSearchClear.hidden = !addQuery.trim();
}

function openAddSheet(tab = 'apps') {
  setDrawer(false);
  closeSettings();
  activeAppCat = 'all';
  addQuery = '';
  syncAddSearchUi();
  showAddTab(tab);
  renderPopular();
  renderWidgetCards();
  addSheet.showModal();
}
function showAddTab(tab) {
  addTab = tab;
  addSheet.querySelectorAll('#addTabs button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tab === tab)));
  addSheet.querySelectorAll('.as-pane').forEach((p) => {
    const was = p.hidden;
    p.hidden = p.dataset.pane !== tab;
    if (was && !p.hidden && !reducedMotion()) p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
}
addSheet.querySelectorAll('#addTabs button').forEach((b) => b.addEventListener('click', () => {
  showAddTab(b.dataset.tab);
  if (addQuery.trim()) {
    if (b.dataset.tab === 'apps') renderPopular();
    else renderWidgetCards();
  }
}));
addSearchEl.addEventListener('input', () => {
  addQuery = addSearchEl.value;
  addSearchClear.hidden = !addQuery.trim();
  if (addTab === 'apps') renderPopular();
  else renderWidgetCards();
});
addSearchEl.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && addQuery) {
    e.preventDefault();
    e.stopPropagation();
    addQuery = '';
    syncAddSearchUi();
    if (addTab === 'apps') renderPopular();
    else renderWidgetCards();
  }
});
addSearchClear.addEventListener('click', () => {
  addQuery = '';
  syncAddSearchUi();
  if (addTab === 'apps') renderPopular();
  else renderWidgetCards();
  addSearchEl.focus();
});
$('#addClose').addEventListener('click', () => addSheet.close());
addSheet.addEventListener('click', (e) => { if (e.target === addSheet) addSheet.close(); }); // click on the backdrop
addSheet.addEventListener('close', () => { quick.seq++; resetQuick(); addQuery = ''; syncAddSearchUi(); });

/* ---------- popular-pick icons: found like bar icons, cached briefly ---------- */
// Kept for two weeks then dropped; an icon moves to the app itself once it's added.
const POP_KEY = 'popicons';
const POP_TTL = 1000 * 60 * 60 * 24 * 14;
let popIcons = null;
let popSaveTimer;
const popQueue = [];
let popRunning = 0;
async function loadPopIcons() {
  if (popIcons) return popIcons;
  const all = (await store.get(POP_KEY))[POP_KEY] || {};
  popIcons = {};
  for (const [host, v] of Object.entries(all)) {
    if (isPopCacheFresh(v, ICON_PIPELINE, POP_TTL)) popIcons[host] = v;
  }
  if (Object.keys(popIcons).length !== Object.keys(all).length) savePopIcons();
  return popIcons;
}
function savePopIcons() {
  clearTimeout(popSaveTimer);
  popSaveTimer = setTimeout(() => store.set({ [POP_KEY]: popIcons }), 400);
}
const popSrc = (icon) => (icon.kind === 'remote' ? icon.url : icon.dataUrl);
// Cached popular-pick entries stay valid only for the current ICON_PIPELINE and TTL.
const popFresh = (v) => isPopCacheFresh(v, ICON_PIPELINE, POP_TTL);
const popPending = new Set();
function queuePopIcon(name, url, host) {
  if (popPending.has(host)) return;
  popPending.add(host);
  popQueue.push([name, url, host]);
  pumpPop();
}
function pumpPop() {
  while (popRunning < 3 && popQueue.length) {
    const [name, url, host] = popQueue.shift();
    if (popFresh(popIcons[host])) { popPending.delete(host); continue; }
    popRunning++;
    resolveIcon(url, { brandfetchId: state.settings.brandfetchId, name })
      .then((res) => {
        if (res.source === 'letter') return;
        const { bare: _bare, ...icon } = res;
        popIcons[host] = { at: Date.now(), pv: ICON_PIPELINE, icon };
        savePopIcons();
        const img = $('#popGrid').querySelector(`[data-host="${host}"] img`);
        if (img) { img.src = popSrc(icon); img.parentElement.classList.add('full'); }
      })
      .catch(() => {})
      .finally(() => { popRunning--; popPending.delete(host); pumpPop(); });
  }
}

/* ---------- add a link, right in the sheet ---------- */
const quick = { seq: 0, url: '', icon: null, custom: false, busy: false, nameTouched: false };
const qUrl = $('#asUrl'), qName = $('#asName'), qBtn = $('#asAddBtn'), qIcon = $('#asAddIcon'), qNote = $('#asAddNote');
const ICON_SVG = qIcon.innerHTML;
function drawQuick(note) {
  qIcon.innerHTML = quick.busy && !quick.custom ? '<span class="spinner"></span>' : quick.icon ? '' : ICON_SVG;
  if (quick.icon && !(quick.busy && !quick.custom)) {
    const img = document.createElement('img');
    img.alt = '';
    img.referrerPolicy = 'strict-origin-when-cross-origin';
    img.src = popSrc(quick.icon);
    qIcon.append(img);
  }
  qIcon.classList.toggle('full', !!quick.icon);
  qBtn.disabled = quick.busy || !qUrl.value.trim();
  const text = note || (quick.busy && !quick.custom ? 'Finding an icon…' : '');
  qNote.textContent = text;
  qNote.classList.toggle('error', !!note);
}
function resetQuick() {
  Object.assign(quick, { url: '', icon: null, custom: false, busy: false, nameTouched: false });
  qUrl.value = qName.value = '';
  $('#asIconUrl').value = '';
  closeIconMenu();
  drawQuick();
}
async function withQuick(fn) {
  const seq = ++quick.seq;
  quick.busy = true;
  drawQuick();
  let err = '';
  try {
    const icon = await fn();
    if (seq === quick.seq) { quick.icon = icon; quick.custom = true; }
  } catch (e) {
    err = e.message || 'That image could not be loaded';
  } finally {
    if (seq === quick.seq) { quick.busy = false; drawQuick(err); }
  }
}
async function quickLookup() {
  let url;
  try { url = normalizeUrl(qUrl.value); } catch (e) { if (qUrl.value.trim()) drawQuick(e.message); return; }
  if (url === quick.url && (quick.icon || quick.busy)) return;
  const seq = ++quick.seq;
  quick.url = url;
  quick.busy = !quick.custom;
  if (!quick.custom) quick.icon = null;
  if (!quick.nameTouched) qName.value = prettyName(url);
  drawQuick();
  const page = await scanPage(url);
  if (seq !== quick.seq) return;
  if (!quick.nameTouched && page.name) qName.value = page.name.slice(0, 28);
  const icon = quick.custom ? null : await resolveIcon(url, { brandfetchId: state.settings.brandfetchId, page, name: qName.value });
  if (seq !== quick.seq) return;
  if (!quick.custom && icon) quick.icon = icon;
  quick.busy = false;
  drawQuick();
}
let quickTimer;
qUrl.addEventListener('input', () => {
  qBtn.disabled = quick.busy || !qUrl.value.trim();
  clearTimeout(quickTimer);
  quickTimer = setTimeout(quickLookup, 650);
});
qUrl.addEventListener('paste', () => { clearTimeout(quickTimer); setTimeout(quickLookup, 0); });
qUrl.addEventListener('blur', () => { clearTimeout(quickTimer); quickLookup(); });
qName.addEventListener('input', () => { quick.nameTouched = true; });
const iconMenu = $('#asIconMenu');
function closeIconMenu() {
  iconMenu.hidden = true;
  $('#asIconUrlRow').hidden = true;
  qIcon.setAttribute('aria-expanded', 'false');
}
function openIconMenu() {
  iconMenu.hidden = false;
  qIcon.setAttribute('aria-expanded', 'true');
  // The sheet clips anything past its edge, and the button sits at the bottom, so the menu opens upward.
  const d = addSheet.getBoundingClientRect();
  const b = qIcon.getBoundingClientRect();
  const mw = iconMenu.offsetWidth, mh = iconMenu.offsetHeight;
  iconMenu.style.left = Math.max(8, Math.min(b.left - d.left, d.width - mw - 8)) + 'px';
  const above = b.top - d.top - 6 - mh;
  iconMenu.style.top = (above >= 8 ? above : b.bottom - d.top + 6) + 'px';
}
qIcon.addEventListener('click', () => (iconMenu.hidden ? openIconMenu() : closeIconMenu()));
document.addEventListener('pointerdown', (e) => {
  if (!iconMenu.hidden && !iconMenu.contains(e.target) && !qIcon.contains(e.target)) closeIconMenu();
});
addSheet.addEventListener('cancel', (e) => { if (!iconMenu.hidden) { e.preventDefault(); closeIconMenu(); } });
$('#asIconFileBtn').addEventListener('click', () => { closeIconMenu(); $('#asIconFile').click(); });
$('#asIconFile').addEventListener('change', () => {
  const file = $('#asIconFile').files[0];
  $('#asIconFile').value = '';
  if (file) withQuick(() => iconFromFile(file));
});
$('#asIconLink').addEventListener('click', () => {
  $('#asIconUrlRow').hidden = false;
  openIconMenu();
  $('#asIconUrl').focus();
});
$('#asIconUrlBtn').addEventListener('click', () => {
  closeIconMenu();
  withQuick(() => iconFromImageUrl($('#asIconUrl').value));
});
$('#asIconUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#asIconUrlBtn').click(); } });
/* Drag a website from the browser (a link, or a tab's address) onto the dock to add it as an app.
   It goes through the same path as the + form, so the icon, name and menu all work the same. */
// Browsers only expose drag data on drop; during dragover we can see the drag's types only.
const hasLinkDrag = (dt) => !!dt && [...dt.types].some((t) => t === 'text/uri-list' || t === 'text/plain' || t === 'text/html');
function droppedUrl(dt) {
  if (!dt) return '';
  const uri = (dt.getData('text/uri-list') || '').split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
  // Some browsers put a link's address only in the text, or inside the HTML of a link.
  const html = dt.getData('text/html') || '';
  const fromHtml = (html.match(/href="(https?:[^"]+)"/i) || [])[1];
  const t = (uri || fromHtml || dt.getData('text/plain') || '').trim();
  return /^https?:\/\/[^\s]+$/i.test(t) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? t : '';
}
const sameApp = (a, b) => { try { return new URL(a).hostname.replace(/^www\./, '') === new URL(b).hostname.replace(/^www\./, ''); } catch { return false; } };
async function addDroppedApp(raw) {
  let url;
  try { url = normalizeUrl(raw); } catch { drawQuick('That isn’t a website link'); return; }
  if (barApps().some((a) => sameApp(a.url, url))) { drawQuick('That site is already in the dock'); return; }
  const page = await scanPage(url).catch(() => ({}));
  const name = (page.name || prettyName(url)).slice(0, 28);
  const app = { id: uid(), name, url, icon: null };
  // Same icon lookup as the + form (site's own icon, then the fallbacks). Shows a tile even if none is found.
  const icon = await resolveIcon(url, { brandfetchId: state.settings.brandfetchId, page, name }).catch(() => null);
  if (icon) await applyIcon(app, icon).catch(() => {});
  barApps().push(app);
  save();
  renderPopular();
  await renderDock();
  drawQuick(`${app.name} added`);
}
{
  const dock = $('#dock');
  let over = 0;
  dock.addEventListener('dragenter', (e) => {
    if (!hasLinkDrag(e.dataTransfer) || dragId) return; // our own tile reorder keeps its own behaviour
    e.preventDefault(); over++; dock.classList.add('drop-over');
  });
  dock.addEventListener('dragover', (e) => {
    if (!hasLinkDrag(e.dataTransfer) || dragId) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
  });
  dock.addEventListener('dragleave', (e) => { if (!dock.contains(e.relatedTarget) && --over <= 0) { over = 0; dock.classList.remove('drop-over'); } });
  dock.addEventListener('drop', (e) => {
    over = 0; dock.classList.remove('drop-over');
    if (dragId) return;
    const url = droppedUrl(e.dataTransfer);
    if (!url) { drawQuick('Drop a website link or a tab here'); return; }
    e.preventDefault();
    addDroppedApp(url);
  });
}
$('#asAdd').addEventListener('submit', async (e) => {
  e.preventDefault();
  let url;
  try { url = normalizeUrl(qUrl.value); } catch (err) { drawQuick(err.message); return; }
  if (quick.busy) return;
  const app = { id: uid(), name: (qName.value.trim() || prettyName(url)).slice(0, 28), url, icon: null };
  if (quick.icon && (quick.custom || quick.url === url)) await applyIcon(app, quick.icon);
  barApps().push(app);
  save();
  resetQuick();
  drawQuick(`${app.name} added`);
  qNote.classList.remove('error');
  renderPopular();
  await renderDock();
});

async function renderPopular({ fan = false } = {}) {
  const q = addQuery.trim().toLowerCase();
  const sets = $('#popSets');
  sets.innerHTML = '';
  sets.hidden = false;
  for (const cat of APP_CATEGORIES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.className = 'as-cat-chip';
    b.textContent = cat.label;
    b.setAttribute('aria-selected', String(activeAppCat === cat.id));
    b.addEventListener('click', () => {
      if (activeAppCat === cat.id) return;
      activeAppCat = cat.id;
      renderPopular({ fan: true });
    });
    sets.append(b);
  }
  $('#popTitle').textContent = pickerHeading(profile()?.name, { hasQuery: !!q, modesVisible: modesOn() });
  const have = new Map(barApps().map((a) => [hostOf(a.url), a]));
  const cache = await loadPopIcons();
  const grid = $('#popGrid');
  grid.innerHTML = '';
  const showNotes = (activeAppCat === 'all' || activeAppCat === 'productivity') && (!q || 'notes'.includes(q));
  if (showNotes) grid.append(notesPopItem());
  const entries = filterCatalogApps(APP_CATALOG, activeAppCat, q);
  for (const { name, url } of entries) {
    const host = hostOf(url);
    const mine = have.get(host);
    const saved = cache[host];
    const savedFresh = popFresh(saved);
    const mineNeedsRefresh = mine ? needsIcon(mine) : true;
    const hitUrl = resolvePickerDisplaySrc({
      mine,
      mineSrc: mine?.icon ? iconSrc(mine) : '',
      mineNeedsRefresh,
      savedFresh,
      saved,
    });
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.host = host;
    b.className = 'pop-item' + (have.has(host) ? ' added' : '');
    b.title = have.has(host) ? `Remove ${name} from your bar` : `Add ${name}`;
    b.setAttribute('aria-pressed', String(have.has(host)));
    b.innerHTML = `<span class="pop-icon${hitUrl ? ' full' : ''}"><img alt=""></span><span class="pop-name"></span><span class="pop-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;
    b.querySelector('.pop-name').textContent = name;
    const img = b.querySelector('img');
    img.referrerPolicy = 'strict-origin-when-cross-origin';
    img.src = hitUrl || `https://www.google.com/s2/favicons?domain=${host}&sz=64`;
    img.onerror = () => { img.onerror = null; img.parentElement.classList.add('full'); img.src = letterTile(name); };
    if (!savedFresh) queuePopIcon(name, url, host);
    b.addEventListener('click', async () => {
      if (b.classList.contains('added')) {
        const s = setup();
        s.apps = (s.apps || []).filter((a) => hostOf(a.url) !== host);
        popAnim(b, false);
        b.classList.remove('added');
        b.title = `Add ${name}`;
        b.setAttribute('aria-pressed', 'false');
        save();
        await renderDock();
        return;
      }
      const app = { id: uid(), name, url, icon: null };
      const cached = popFresh(popIcons[host]) ? popIcons[host].icon : null;
      if (cached) await applyIcon(app, cached);
      barApps().push(app);
      popAnim(b, true);
      b.classList.add('added');
      b.title = `Remove ${name} from your bar`;
      b.setAttribute('aria-pressed', 'true');
      save();
      await renderDock();
    });
    grid.append(b);
  }
  const emptyEl = $('#popEmpty');
  const isEmpty = !showNotes && entries.length === 0;
  emptyEl.hidden = !isEmpty;
  if (isEmpty) {
    emptyEl.innerHTML = '';
    const msg = document.createElement('span');
    msg.textContent = activeAppCat !== 'all'
      ? `No apps in ${APP_CATEGORIES.find((c) => c.id === activeAppCat)?.label || 'this category'}${q ? ` matching “${addQuery.trim()}”` : ''}. `
      : 'No matching apps. You can still add any website below.';
    emptyEl.append(msg);
    if (activeAppCat !== 'all') {
      const showAll = document.createElement('button');
      showAll.type = 'button';
      showAll.className = 'btn sm ghost as-empty-btn';
      showAll.textContent = 'Show All';
      showAll.addEventListener('click', () => { activeAppCat = 'all'; renderPopular({ fan: true }); });
      emptyEl.append(showAll);
    }
  }
  if (fan && !reducedMotion()) [...grid.children].forEach((el, i) => el.animate(
    [{ opacity: 0, transform: 'translateY(10px) scale(.94)' }, { opacity: 1, transform: 'none' }],
    { duration: 320, delay: Math.min(i, 16) * 14, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}

// Adding pops the icon up; removing gives it a little squash.
function popAnim(b, added) {
  if (reducedMotion()) return;
  const icon = b.querySelector('.pop-icon');
  icon.animate(added
    ? [{ transform: 'scale(1)' }, { transform: 'scale(.82)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }]
    : [{ transform: 'scale(1)' }, { transform: 'scale(.86)' }, { transform: 'scale(1)' }],
  { duration: added ? 420 : 300, easing: 'cubic-bezier(.3,1.4,.5,1)' });
}

// "Notes" in the add sheet: ticked when it's on the bar; tap to add it back or take it off.
function notesPopItem() {
  const b = document.createElement('button');
  b.type = 'button';
  const sync = () => {
    const on = barApps().some((a) => a.builtin === 'notes');
    b.className = 'pop-item builtin' + (on ? ' added' : '');
    b.title = on ? 'Remove Notes from your bar' : 'Add Notes';
    b.setAttribute('aria-pressed', String(on));
  };
  b.innerHTML = `<span class="pop-icon full"><img alt="" src="${NOTES_ICON}"></span><span class="pop-name">Notes</span><span class="pop-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;
  b.addEventListener('click', async () => {
    const apps = barApps();
    const i = apps.findIndex((a) => a.builtin === 'notes');
    if (i >= 0) apps.splice(i, 1); else apps.push(notesApp());
    popAnim(b, i < 0);
    sync();
    save();
    await renderDock();
  });
  sync();
  return b;
}

// Custom App header shortcut: smoothly reveal the existing Add a link form from anywhere in the picker.
$('#asCustomShortcut')?.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  const form = $('#asAdd');
  if (!form) return;
  form.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'end' });
  form.classList.remove('as-own-pulse');
  void form.offsetWidth;
  form.classList.add('as-own-pulse');
  setTimeout(() => { $('#asUrl')?.focus({ preventScroll: true }); }, reducedMotion() ? 0 : 280);
});

function renderWidgetCards() {
  const q = addQuery.trim();
  const box = $('#widgetCards');
  box.innerHTML = '';
  let strip = $('#widgetPresetStrip');
  if (!strip) {
    strip = document.createElement('div');
    strip.id = 'widgetPresetStrip';
    strip.className = 'as-preset-strip';
    box.before(strip);
  }
  strip.hidden = !!q;
  strip.innerHTML = '';
  if (!q) {
    const head = document.createElement('div');
    head.className = 'as-preset-head';
    head.innerHTML = '<div class="as-preset-titles"><span class="as-title">Presets</span><span class="as-preset-sub">Layouts ask before replacing existing widgets</span></div>';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn sm primary';
    saveBtn.textContent = 'Save current';
    saveBtn.disabled = !(setup().widgets || []).length;
    saveBtn.addEventListener('click', () => saveCurrentPreset());
    head.append(saveBtn);
    strip.append(head);

    const addGroup = (label, items) => {
      if (!items.length) return;
      const g = document.createElement('div');
      g.className = 'as-preset-group';
      const gl = document.createElement('div');
      gl.className = 'as-preset-group-label';
      gl.textContent = label;
      const pills = document.createElement('div');
      pills.className = 'as-preset-pills';
      for (const p of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'as-preset-pill';
        b.textContent = p.name;
        b.title = p.builtIn ? `${p.description || p.name} (Built-in)` : `Saved preset (${(p.widgets || []).length} widgets)`;
        b.addEventListener('click', async () => {
          addSheet.close();
          await applyWidgetPreset(p);
        });
        pills.append(b);
      }
      g.append(gl, pills);
      strip.append(g);
    };
    addGroup('Built-in', BUILTIN_PRESETS);
    addGroup('Saved', state.presets || []);
  }

  let catTitle = $('#widgetCatTitle');
  if (!catTitle) {
    catTitle = document.createElement('div');
    catTitle.id = 'widgetCatTitle';
    catTitle.className = 'as-preset-group-label as-widget-cat-title';
    box.before(catTitle);
  }
  catTitle.textContent = q ? 'Matching widgets' : 'Individual widgets';

  const entries = filterWidgetEntries(WIDGET_TYPES, q);
  for (const [type, t] of entries) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'widget-card';
    card.innerHTML = '<span class="wc-name"></span><span class="wc-desc"></span>';
    card.querySelector('.wc-name').textContent = t.name;
    card.querySelector('.wc-desc').textContent = t.description;
    card.addEventListener('click', async () => {
      if (!reducedMotion()) await card.animate([{ transform: 'scale(1)' }, { transform: 'scale(.95)' }, { transform: 'scale(1.02)' }], { duration: 220, easing: 'cubic-bezier(.3,1.4,.5,1)' }).finished.catch(() => {});
      addSheet.close();
      if (state.settings.widgetsShown === false) { state.settings.widgetsShown = true; applyWidgetsShown(); }
      widgets.add(type);
    });
    box.append(card);
  }
  $('#widgetEmpty').hidden = entries.length > 0;
}

$('#addBtn').addEventListener('click', () => openAddSheet());

/* ============================ settings ============================ */

const sdlg = $('#settingsDialog');
const ICON = {
  widgets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/></svg>',
  wallpaper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18l6-8 4 5 2.5-3L21 18z"/><circle cx="16.5" cy="7" r="1.6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l4.5 4.5"/></svg>',
  bar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="14" width="18" height="6" rx="2.5"/><rect x="5" y="4" width="5" height="5" rx="1.5"/><rect x="14" y="4" width="5" height="5" rx="1.5"/></svg>',
  watch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M10 9l4 2-4 2z" fill="currentColor"/><path d="M8 20h8" stroke-linecap="round"/></svg>',
  weather: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="8.5" cy="8" r="3"/><path d="M8.5 2.5v1M3 8h1M4.6 4.1l.7.7"/><path d="M8 19h9.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 19z"/></svg>',
  modes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="10" rx="5"/><circle cx="16" cy="12" r="3" fill="currentColor"/></svg>',
  about: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/></svg>',
  data: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/></svg>',
};
const pct = (v) => `${v}%`;
const typeSlider = (key, label, min, max, step, format) => ({
  type: 'slider', key, label, min, max, step, format, onChange: () => applyTypeStyle(),
});

// ---- The settings, by section. Add new settings here. ----
const SETTINGS = [
  {
    id: 'wallpaper',
    title: 'Wallpaper',
    icon: ICON.wallpaper,
    summary: () => {
      const id = profile().wallpaper || 'lumina-alpine-night';
      const base = BUILTINS[id]?.name || currentWallRec?.name || 'Custom';
      const ss = slideshowCfg();
      if (ss.selectionType === 'wallpaper') return `${base}${state.settings.wallBlur ? ' · blurred' : ''}`;
      const col = getCollection(state.wallCollections, ss.collectionId);
      const colCount = col?.items?.length || 0;
      const rot = colCount >= 2
        ? (ss.mode === 'timed' ? ` · ${ss.paused ? 'paused' : formatIntervalLabel(ss.intervalMinutes)}` : ss.mode === 'newtab' ? ` · ${ss.paused ? 'paused' : 'new tab'}` : '')
        : '';
      return `${modesOn() ? profile().name + ': ' : ''}${base}${state.settings.wallBlur ? ' · blurred' : ''}${col ? ` · ${col.name}` : ''}${rot}`;
    },
    items: [
      {
        type: 'custom',
        render: (el) => { el.innerHTML = '<div class="s-hint wall-for" id="wallFor"></div><div class="wall-grid" id="wallGrid"></div>'; },
        refresh: () => { $('#wallFor').textContent = modesOn() ? `Wallpaper for ${profile().name} mode` : 'Wallpaper'; renderWallGrid(); },
      },
      {
        type: 'custom',
        render: (el) => { el.innerHTML = '<div class="wc-panel" id="wallCollectionsPanel"></div>'; },
        refresh: () => renderCollectionsPanel(),
      },
      {
        type: 'custom',
        advanced: true,
        render: (el) => { el.innerHTML = '<div class="ss-panel" id="wallSlideshowPanel"></div>'; },
        refresh: () => renderSlideshowPanel(),
      },
      {
        type: 'custom',
        advanced: true,
        render: (el) => {
          // A drop-down: the name and its state; the description and buttons open below it.
          el.innerHTML = `<details class="engine-dd">
            <summary><span class="s-title">3D Wallpaper Engine</span><span class="engine-state" id="engineState"></span>
              <svg class="chev" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9 6l6 6-6 6"/></svg></summary>
            <div class="engine-body">
              <p class="engine-desc" id="engineSub"></p>
              <div class="engine-progress" id="engineProg" hidden><span></span></div>
              <div class="engine-btns" id="engineActions"></div>
            </div></details>`;
        },
        refresh: () => renderEngineRow(),
      },
      { type: 'slider', key: 'wallBlur', label: 'Wallpaper blur', advanced: true, min: 0, max: 20, step: 1, format: (v) => (+v ? String(v) : 'Off'), onChange: () => applyTypeStyle() },
    ],
  },
  {
    id: 'clock',
    title: 'Clock',
    icon: ICON.clock,
    summary: () => (state.settings.clockMini ? 'Small, in the top bar' : `At ${currentClockTop()}% · ${state.settings.clockScale}% size`) + ` · ${state.settings.clock24 ? '24' : '12'}-hour`,
    items: [
      // Everyday: Position, Size, 24-hour time. Advanced adds Weight, Fade, Colour and the rest.
      {
        type: 'segment', key: 'clockStyle', label: 'Clock style',
        hint: () => {
          const meta = currentWallpaperMeta();
          const eff = resolveEffectiveClockStyle(state.settings.clockStyle, meta);
          if (!meta.capabilities.hasDepth) return meta.capabilities.depthReason;
          if (eff.requested === 'auto') return `Auto (${eff.style === 'depth' ? 'Depth Clock' : 'Normal Clock'}) — recommended for ${meta.name}`;
          return eff.style === 'depth'
            ? 'Depth clock layered behind the foreground cut-out'
            : 'Normal clock layered in front of the scene';
        },
        options: [
          { value: 'auto', label: 'Auto' },
          {
            value: 'depth',
            label: 'Depth',
            disabled: () => !currentWallpaperHasDepth(),
            title: () => (currentWallpaperHasDepth() ? 'Place clock behind foreground cut-out' : currentWallpaperMeta().capabilities.depthReason),
          },
          { value: 'normal', label: 'Normal' },
        ],
        onChange: () => applyTypeStyle(),
      },
      {
        type: 'slider', key: 'depthStrength', label: 'Depth level', advanced: true, min: 0, max: 100, step: 1, format: pct,
        hint: 'Controls how strongly the foreground cut-out overlaps the clock',
        when: () => currentWallpaperHasDepth(),
        off: () => !!state.settings.clockMini || resolveEffectiveClockStyle(state.settings.clockStyle, currentWallpaperMeta()).style !== 'depth',
        onChange: () => applyTypeStyle(),
      },
      {
        type: 'segment', key: 'clockTreatment', label: 'Contrast', advanced: true,
        hint: 'Shadow treatment for legibility on bright or detailed scenes',
        options: [
          { value: 'auto', label: 'Auto' },
          { value: 'none', label: 'Clean' },
          { value: 'soft', label: 'Soft' },
          { value: 'strong', label: 'Strong' },
        ],
        off: () => !!state.settings.clockMini,
        onChange: () => applyClockColor(),
      },
      {
        type: 'slider', label: 'Position', hint: 'Saved with this wallpaper, along with the rest of the clock', min: 2, max: 40, step: 0.5, format: pct,
        get: currentClockTop, set: setClockTop, off: () => !!state.settings.clockMini,
      },
      { ...typeSlider('clockScale', 'Size', 50, 150, 1, pct), off: () => !!state.settings.clockMini },
      { ...typeSlider('clockWeight', 'Weight', 200, 700, 1), advanced: true, off: () => !!state.settings.clockMini },
      {
        type: 'slider', label: 'Fade', hint: 'Fades out toward the bottom, into the scene', advanced: true, min: 0, max: 100, step: 5, format: (v) => (+v ? v + '%' : 'Off'),
        get: () => state.settings.clockFade ?? 0, set: (v) => { state.settings.clockFade = +v; applyClockColor(); save(); },
        off: () => !!state.settings.clockMini,
      },
      { type: 'custom', advanced: true, render: renderClockColors, refresh: (el) => { if (!el.contains(document.activeElement)) renderClockColors(el); } },
      {
        type: 'toggle', key: 'clock24', label: '24-hour time',
        hint: () => (state.settings.clock24 ? 'Like 15:45, here and in widgets and weather' : 'Off: 12-hour, like 3:45 pm, everywhere'),
        onChange: (v) => { setClock24(v); lastMinute = ''; widgets.reset(); },
      },
      {
        type: 'toggle', label: 'Show seconds', hint: 'HH:MM:SS, with smaller seconds. Saved with this wallpaper',
        get: () => !!state.settings.clockSeconds, set: (v) => { state.settings.clockSeconds = !!v; save(); },
        onChange: () => { lastMinute = ''; },
      },
      {
        type: 'toggle', label: 'Show date', advanced: true, hint: 'The day and date above the time',
        get: () => state.settings.showDate !== false, set: (v) => { state.settings.showDate = v; save(); }, onChange: () => applyTypeStyle(),
      },
      {
        type: 'toggle', key: 'clockMini', label: 'Small, in the top bar', advanced: true,
        hint: 'In line with the mode switch',
        onChange: () => { applyTypeStyle(); settingsUI.refresh(); },
      },
      {
        type: 'buttons',
        buttons: [
          { label: 'Customize wallpaper', kind: 'primary', onClick: () => openWallpaperEditor(profile().wallpaper || FALLBACK_WALL_ID) },
          { label: 'Reset clock', onClick: resetClock },
        ],
      },
    ],
  },
  {
    id: 'toolbar',
    title: 'Toolbar',
    icon: ICON.bar,
    summary: () => {
      const hidden = TOOLBAR_CONTROLS.filter(([k]) => state.settings[k] === false).length;
      const base = hidden ? `${hidden} hidden · Ctrl+, opens settings` : 'All buttons shown';
      const parts = [base];
      if (state.settings.headerVisibility === 'hover') parts.push('Header on hover');
      if (state.settings.dockControlsVisibility === 'hover') parts.push('Dock controls on hover');
      return parts.join(' · ');
    },
    items: [
      {
        type: 'segment', key: 'headerVisibility', label: 'Header button visibility', info: true,
        hint: () => (state.settings.headerVisibility === 'hover'
          ? 'Top controls reveal on hover, keyboard focus or tap.'
          : 'Keep mode switcher, widgets and night buttons visible.'),
        options: [{ value: 'always', label: 'Always visible' }, { value: 'hover', label: 'Show on hover' }],
        onChange: () => applyHeaderVisibility(),
      },
      {
        type: 'segment', key: 'dockControlsVisibility', label: 'Dock controls visibility', info: true,
        hint: () => (state.settings.dockControlsVisibility === 'hover'
          ? 'Settings and + collapse until you hover the dock’s right edge (250ms) or focus with keyboard.'
          : 'Keep Settings and + always visible on the dock.'),
        options: [{ value: 'always', label: 'Always visible' }, { value: 'hover', label: 'Hide until needed' }],
        onChange: () => applyDockControlsVisibility(),
      },
      { type: 'toggle', key: 'showSettingsBtn', label: 'Settings button', hint: 'Open settings anytime with Ctrl+,', onChange: () => applyToolbarVisibility() },
      { type: 'toggle', key: 'showAddBtn', label: 'Add button (+)', hint: 'Add apps and widgets', onChange: () => applyToolbarVisibility() },
      { type: 'toggle', key: 'showNightBtn', label: 'Night mode button', onChange: () => applyToolbarVisibility() },
      { type: 'toggle', key: 'showWidgetsBtn', label: 'Widgets button', hint: 'The top-right button that hides widgets', onChange: () => applyToolbarVisibility() },
      { type: 'buttons', buttons: [{ label: 'Show all buttons', onClick: () => { for (const [k] of TOOLBAR_CONTROLS) state.settings[k] = true; applyToolbarVisibility(); save(); settingsUI.refresh(); } }] },
      {
        type: 'custom', advanced: false,
        render: (el) => { el.innerHTML = '<div class="s-label"><div class="s-title">Quick Hide widgets</div><div class="s-hint" data-info="1">Ctrl+Shift+H (⌘⇧H on Mac) hides every widget and shows them again in the same places. Nothing is deleted.</div></div>'; },
      },
    ],
  },
  {
    id: 'search',
    title: 'Search',
    icon: ICON.search,
    summary: () => (!searchShown() ? ((modesOn() && state.settings.splitModes) ? `Off in ${profile().name}` : 'Off') : `${(ENGINES.find((e) => e.id === state.settings.searchEngine) || ENGINES[0]).name}${state.settings.searchApps === false ? '' : ' · finds your apps too'}`),
    items: [
      {
        type: 'toggle', label: 'Show search bar',
        hint: () => ((modesOn() && state.settings.splitModes) ? `Just for ${profile().name} mode` : ''),
        get: () => searchShown(), set: (v) => { setup().showSearch = v; save(); },
        onChange: () => applySearchOn(),
      },
      {
        type: 'custom', when: () => searchShown(),
        render: (el) => {
          el.classList.add('s-select-row');
          el.innerHTML = '<div class="s-label"><div class="s-title">Search with</div><div class="s-hint">You can also pick it in the search bar</div></div><div class="s-engine-slot" id="engineSelectSlot"></div>';
        },
        refresh: (el) => {
          const slot = el.querySelector('#engineSelectSlot');
          if (!slot) return;
          slot.replaceChildren(createGlassSelect({
            value: state.settings.searchEngine || 'google',
            ariaLabel: 'Search engine',
            options: ENGINES.map((e) => ({ value: e.id, label: e.name })),
            onChange: (v) => { state.settings.searchEngine = v; save(); searchUI.refresh(); settingsUI.refresh(); },
          }));
        },
      },
      {
        type: 'toggle', label: 'Remember last service', advanced: true, when: () => searchShown(),
        hint: () => (state.settings.searchRemember === false ? 'Each new tab starts with the service above' : 'The one you pick in the search bar becomes the default'),
        get: () => state.settings.searchRemember !== false, set: (v) => { state.settings.searchRemember = v; save(); },
      },
      {
        type: 'toggle', label: 'Find my apps', advanced: true, when: () => searchShown(),
        hint: 'Show your apps that match as you type',
        get: () => state.settings.searchApps !== false, set: (v) => { state.settings.searchApps = v; save(); }, onChange: () => searchUI.refresh(),
      },
      {
        type: 'segment', label: 'Open in', advanced: true, when: () => searchShown(),
        options: [{ value: false, label: 'Same tab' }, { value: true, label: 'New tab' }],
        get: () => !!state.settings.searchNewTab, set: (v) => { state.settings.searchNewTab = v; save(); },
      },
      {
        type: 'toggle', label: 'Start typing anywhere', advanced: true, when: () => searchShown(),
        hint: 'Typing on the page jumps into search. / always works',
        get: () => state.settings.searchAnywhere !== false, set: (v) => { state.settings.searchAnywhere = v; save(); },
      },
      {
        type: 'toggle', label: 'Keyboard hints', advanced: true, when: () => searchShown(),
        hint: 'The Enter / Shift + Enter line under the search bar',
        get: () => state.settings.searchHints !== false, set: (v) => { state.settings.searchHints = v; save(); }, onChange: () => searchUI.refresh(),
      },
    ],
  },
  {
    id: 'appbar',
    title: 'App bar',
    icon: ICON.bar,
    summary: () => `${state.settings.barStyle === 'drawer' ? 'Drawer' : 'Bar'} · ${state.settings.barCount} icons · ${state.settings.barScale}% size`,
    items: [
      {
        type: 'segment', key: 'barStyle', label: 'Style',
        hint: () => (state.settings.barStyle === 'drawer' ? 'First apps in the bar, the arrow opens the rest' : 'Scrolls sideways when apps don’t fit'),
        options: [{ value: 'bar', label: 'Bar' }, { value: 'drawer', label: 'Drawer' }],
        onChange: () => renderDock(),
      },
      { type: 'slider', key: 'barScale', label: 'Bar size', min: 70, max: 150, step: 1, format: pct, onChange: () => applyTypeStyle() },
      { type: 'slider', key: 'barCount', label: 'Icons shown', min: 3, max: 16, step: 1, advanced: true, onChange: () => renderDock() },
      {
        type: 'toggle', key: 'appsNewTab', label: 'Open apps in a new tab', advanced: true,
        hint: 'Keeps this page open behind them', onChange: () => renderDock(),
      },
      {
        type: 'text', key: 'brandfetchId', label: 'Brandfetch client ID', advanced: true, info: true,
        placeholder: 'Optional',
        hint: 'Extra icon source. Free ID at developers.brandfetch.com.',
        onChange: () => {
          for (const a of state.shared?.apps || []) { delete a.bfTriedAt; delete a.bfMissAt; }
          for (const p of state.profiles) for (const a of p.apps || []) { delete a.bfTriedAt; delete a.bfMissAt; }
          renderDock();
        },
      },
      {
        type: 'buttons', label: 'App icons',
        hint: () => ((modesOn() && state.settings.splitModes) ? 'Look up every icon in this mode again' : 'Look up every icon in the bar again'),
        advanced: true,
        buttons: [{
          label: 'Refresh icons',
          onClick: (btn) => {
            for (const a of barApps()) { if (a.icon?.source === 'custom') continue; delete a.bfMissAt; queueIcon(a); }
            btn.textContent = 'Refreshing…';
            setTimeout(() => { btn.textContent = 'Refresh icons'; }, 1500);
          },
        }],
      },
    ],
  },
  {
    id: 'widgets',
    title: 'Widgets',
    icon: ICON.widgets,
    summary: () => `${(setup().widgets || []).length} active · ${state.settings.widgetsFree ? 'Move freely' : 'Snap to grid'}`,
    items: [
      {
        type: 'custom',
        render: (el) => { el.classList.add('preset-row'); el.innerHTML = '<div class="preset-box" id="presetBox"></div>'; renderPresetBox(el.querySelector('#presetBox')); },
        refresh: (el) => renderPresetBox(el.querySelector('#presetBox')),
      },
      {
        type: 'toggle', key: 'widgetsFree', label: 'Move widgets freely', advanced: true,
        hint: () => (state.settings.widgetsFree ? 'Widgets stay exactly where you drop them' : 'Widgets snap to an invisible grid that shows while you move them'),
        onChange: () => widgets.render(),
      },
    ],
  },
  {
    id: 'watching',
    title: 'Keep watching',
    icon: ICON.watch,
    summary: () => {
      if (!watchShown()) return (modesOn() && state.settings.splitModes) ? `Off in ${profile().name}` : 'Off';
      const on = WATCH_SERVICES.filter((svc) => state.settings[svc.setting] !== false).map((svc) => svc.name);
      return on.length ? on.join(', ') : 'Off';
    },
    items: [
      {
        type: 'toggle', label: 'Show Keep watching',
        hint: () => ((modesOn() && state.settings.splitModes) ? `Just for ${profile().name} mode` : 'Pick up shows where you left off'),
        get: () => watchShown(),
        set: (v) => {
          // Keep watching takes room from the bottom of the widget area: refuse while widgets fill it.
          if (v && !roomForWatch()) {
            uiAlert({ title: 'No room for Keep watching', message: 'Your widgets fill the space Keep watching needs. Remove some widgets to turn on Keep watching.' });
            return;
          }
          setup().showWatch = v; save();
        },
        onChange: () => renderContinue(),
      },
    ].concat(WATCH_SERVICES.map((svc) => ({
      type: 'toggle', key: svc.setting, label: svc.name, advanced: true, when: () => watchShown(),
      hint: {
        prime: 'Your last show with time left',
        netflix: 'Artwork appears once you’ve browsed Netflix in this browser',
        hotstar: 'Best effort: JioHotstar’s pages change often',
      }[svc.id],
      onChange: async (on) => { if (!on) await store.remove(watchKey(svc.id)); renderContinue(); },
    }))),
  },
  {
    id: 'weather',
    title: 'Weather',
    icon: ICON.weather,
    summary: () => (state.settings.weatherOn
      ? `${state.settings.weatherUnit === 'fahrenheit' ? '°F' : '°C'} · ${locName() || 'No location set'}`
      : 'Off'),
    items: [
      { type: 'toggle', key: 'weatherOn', label: 'Show weather', hint: () => (state.settings.weatherOn && !state.settings.weatherLoc ? 'Choose a location below to see it' : 'Next to the date'), onChange: () => { refreshWeather(true); settingsUI.refresh(); } },
      {
        type: 'segment', key: 'weatherUnit', label: 'Units',
        options: [{ value: 'celsius', label: '°C' }, { value: 'fahrenheit', label: '°F' }],
        onChange: () => refreshWeather(true),
      },
      { type: 'custom', render: renderLocationRow, refresh: refreshLocationRow },
    ],
  },
  {
    id: 'modes',
    title: 'Modes',
    icon: ICON.modes,
    summary: () => {
      if (!modesOn()) return 'One mode';
      const n = state.profiles.length;
      return `${n} modes · ${state.settings.splitModes ? 'separate setups' : 'shared setup'}`;
    },
    items: [
      {
        type: 'toggle', key: 'modesOn', label: 'Mode switcher',
        hint: () => (modesOn() ? 'Switch between your modes from the top left' : `Off: one mode, using your ${profile().name} apps and wallpaper`),
        onChange: () => { renderProfiles(); syncAdvanced(); renderContinue(); applyWallpaper(); },
      },
      {
        type: 'custom', advanced: true, when: modesOn,
        render: (el) => { el.innerHTML = '<div class="s-label"><div class="s-title">Modes</div><div class="s-hint" data-info="1">Each mode has its own wallpaper and clock. When Separate setups is on, apps and widgets are also independent per mode.</div></div><div class="mode-list" id="modeList"></div>'; },
        refresh: renderModeList,
      },
      {
        type: 'toggle', label: 'Separate setups', advanced: true, when: modesOn, info: true,
        hint: 'When on, each mode keeps its own app bar, widgets, weather and night mode. When off, only wallpapers and clocks differ.',
        get: () => !!state.settings.splitModes,
        set: (v) => {
          setSplitModes(v);
          applyAllSettings();
          applySearchOn();
          widgets.reset();
          renderDock();
          renderContinue();
          syncAdvanced();
        },
      },
    ],
  },
  {
    id: 'data',
    title: 'Backup',
    icon: ICON.data,
    advanced: true,
    summary: () => 'Export or restore apps, widgets, notes and wallpapers',
    items: [
      {
        type: 'buttons', label: 'Backup archive', hint: 'Apps, modes, widgets, notes, presets, settings and wallpapers (.zip)',
        buttons: [
          { label: 'Export', onClick: exportBackup },
          { label: 'Import', file: true, accept: '.zip,application/zip,application/json', onFile: importBackup },
        ],
      },
      {
        type: 'buttons', label: 'Start over', hint: 'Apps, modes, widgets, notes, wallpapers and settings',
        buttons: [{ label: 'Reset everything', kind: 'danger-ghost', onClick: resetEverything }],
      },
    ],
  },
  {
    id: 'about',
    title: 'About',
    icon: ICON.about,
    summary: () => `${PRODUCT_NAME}${appVersion ? ` ${appVersion}` : ''}${updateFound ? ` · ${updateFound.version} is out` : ''}`,
    items: [
      {
        type: 'custom', label: 'Tab',
        render: (el) => {
          el.innerHTML = `<div class="s-label"><div class="s-title">Custom tab title and icon</div><div class="s-hint">Overrides only the browser tab strip; ${PRODUCT_NAME} identity stays unchanged</div></div><div class="tab-id"><input type="text" class="s-input" id="tabTitleIn" maxlength="28" placeholder="${PRODUCT_NAME}" aria-label="Custom tab title"><button type="button" class="tab-icon-btn" id="tabIconBtn" title="Change the tab icon" aria-label="Change the tab icon"><img alt="" id="tabIconImg"></button></div>`;
          const inp = el.querySelector('#tabTitleIn');
          inp.value = state.settings.tabTitle || '';
          inp.addEventListener('change', () => { state.settings.tabTitle = inp.value.trim(); save(); applyTabIdentity(); settingsUI.refresh(); });
          el.querySelector('#tabIconBtn').addEventListener('click', (e) => openTabIconPicker(e.currentTarget));
          el.querySelector('#tabIconImg').src = state.settings.tabIcon || TAB_ICON_DEFAULT;
        },
        refresh(el) {
          const inp = el.querySelector('#tabTitleIn');
          if (inp && document.activeElement !== inp) inp.value = state.settings?.tabTitle || '';
          el.querySelector('#tabIconImg').src = state.settings?.tabIcon || TAB_ICON_DEFAULT;
        },
      },
      {
        type: 'toggle', key: 'updateCheck', label: 'Tell me about new versions',
        hint: 'Checks GitHub once a day and shows a small notice',
        onChange: (v) => { if (v) showUpdate(); else hideUpdate(); },
      },
      {
        type: 'buttons', label: 'Updates', info: true,
        hint: () => getInstallChannelInfo().explanation,
        buttons: [
          { label: 'Check for updates', onClick: (btn) => runUpdateCheck(btn) },
        ],
      },
      {
        type: 'custom',
        render: (el) => { el.classList.add('rel-row'); el.innerHTML = '<div class="rel-box" id="releasesBox"></div>'; renderReleasesBox(el.querySelector('#releasesBox')); },
        refresh: (el) => { renderReleasesBox(el.querySelector('#releasesBox')); },
      },
      {
        type: 'custom',
        render: (el) => {
          el.className = 's-row s-about-credit';
          el.innerHTML = '<div class="s-label"><div class="s-title">Lumina Tab</div><div class="s-hint">Independently maintained under the MIT License. Built upon BetterTab by Rahul — original notices preserved in LICENSE.</div></div>';
        },
      },
    ],
  },
];

let settingsUI = { refresh() {} };

function setClockTop(v) {
  applyClockTop(v);
  const p = profile();
  const id = wallKey(p);
  p.wallClocks = { ...p.wallClocks, [id]: { ...p.wallClocks?.[id], top: v } };
  save();
}

/** Drag the clock anywhere in the scene. It stays behind the mountains (the cut-out is above it),
    so the depth effect holds. Movement is shown with a transform while dragging, then saved once
    on release, so it stays smooth. Not available in the small top-bar clock. */
function initClockDrag() {
  const clock = $('#clock');
  const time = document.querySelector('.time');
  const root = document.documentElement.style;
  let drag = null;
  const allowed = () => !document.body.classList.contains('clock-mini') && !time.classList.contains('clock-hold');

  // Grid mode ("Move widgets freely" off): the clock snaps to the widgets' cells and the grid shows,
  // lit around the pointer exactly as when a widget is moved. Free mode: it lands where you drop it.
  let gridCtx = null;
  const bounds = () => ({
    left: currentClockX(), top: currentClockTop(), width: innerWidth,
    wallH: parseFloat(root.getPropertyValue('--wall-h')) || innerHeight,
  });
  clock.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !allowed()) return;
    // Where the clock is before it moves. During the drag the clock is only translated, so its
    // top-left is this plus the offset. (Reading its rectangle after the move already includes the
    // offset, which is how an earlier version counted it twice.)
    const r = clock.getBoundingClientRect();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, left: r.left, top: r.top };
    clock.setPointerCapture(e.pointerId);
    clock.classList.add('grabbing');
    e.preventDefault();
    const snapping = !state.settings.widgetsFree;
    gridCtx = snapping ? widgets.gridForClock([4, 2]) : null;
    if (gridCtx?.on) { gridCtx.show(true); gridCtx.track(e.clientX, e.clientY, drag.left, drag.top); }
  });
  clock.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dx, dy } = limitDrag(e.clientX - drag.x, e.clientY - drag.y, bounds());
    drag.dx = dx;
    drag.dy = dy;
    time.style.translate = `calc(var(--clock-x, 0vw) + ${dx}px) ${dy}px`;
    if (gridCtx?.on) gridCtx.track(e.clientX, e.clientY, drag.left + dx, drag.top + dy);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dx, dy, left: x0, top: y0 } = drag;
    drag = null;
    clock.classList.remove('grabbing');
    if (clock.hasPointerCapture(e.pointerId)) clock.releasePointerCapture(e.pointerId);
    const ctx = gridCtx; gridCtx = null;
    if (ctx?.on) ctx.show(false);
    if (!dx && !dy) { time.style.translate = ''; return; }
    const p = profile();
    const id = wallKey(p);
    const drop = { x: x0 + dx, y: y0 + dy };                       // where the clock's top-left is now
    const snapped = ctx?.on ? ctx.snap(drop.x, drop.y) : null;     // the free cell nearest to it, in grid mode
    const { left, top } = dropPosition({ dx, dy, drop, snapped, cur: bounds() });
    // Save the new spot and clear the live offset in the same frame, so there's no jump.
    p.wallClocks = { ...p.wallClocks, [id]: { ...p.wallClocks?.[id], left, top } };
    applyClockX(left);
    applyClockTop(top);
    time.style.translate = '';
    readWallBrightness(id, true);
    save();
    settingsUI.refresh?.();
  };
  clock.addEventListener('pointerup', end);
  clock.addEventListener('pointercancel', end);
}
initClockDrag();

/** Settings → Clock → Reset: everything in the section back to how it starts, for this mode.
    Position and fade go back to what the current wallpaper comes with. */
async function resetClock() {
  if (!(await uiConfirm({ title: 'Reset the clock?', message: 'Style, position, size, weight, fade, colour, contrast, depth strength, 24-hour time, date and small clock return to this wallpaper’s recommended defaults.', confirmLabel: 'Reset' }))) return;
  const st = state.settings, p = profile();
  const id = wallKey(p);
  const meta = getWallpaperMeta(id, currentWallRec?.id === id ? currentWallRec : null);
  const preset = effectiveWallpaperPreset(meta, null);
  st.clockStyle = preset.clockStyle || 'auto';
  st.clockColor = preset.clockColor || 'auto';
  st.clockCustom = preset.clockCustom || DEFAULT_SETTINGS.clockCustom;
  st.clockScale = preset.clockScale ?? DEFAULT_SETTINGS.clockScale;
  st.clockWeight = preset.clockWeight ?? DEFAULT_SETTINGS.clockWeight;
  st.clockFade = preset.clockFade ?? 0;
  st.depthStrength = preset.depthStrength ?? 100;
  st.clockTreatment = preset.clockTreatment || 'auto';
  st.clockMini = DEFAULT_SETTINGS.clockMini;
  st.clock24 = DEFAULT_SETTINGS.clock24;
  st.clockSeconds = DEFAULT_SETTINGS.clockSeconds;
  delete st.showDate;
  if (p.wallClocks?.[id]) { delete p.wallClocks[id]; }
  stashClock();
  contrastCache.invalidateWall(id);
  setClock24(st.clock24); lastMinute = '';
  applyTypeStyle(); applyClockTop();
  readWallBrightness(id, true);
  save(); widgets.reset(); settingsUI.refresh();
}

async function exportBackup(btn) {
  if (btn) btn.disabled = true;
  try {
    const { blob } = await createBackupArchive({ store, listWallpapers, appVersion: appVersion || '1.0.0' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lumina-tab-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (err) {
    uiAlert({ title: 'Could not export backup', message: err?.message || 'An unexpected error occurred while creating the backup archive.' });
  } finally {
    if (btn) btn.disabled = false;
  }
}
async function resetEverything() {
  if (!(await uiConfirm({
    title: 'Reset everything?',
    message: 'Lumina Tab goes back to brand new. Apps, modes, widgets, notes, wallpapers and settings are removed. This can’t be undone.',
    confirmLabel: 'Reset everything',
    danger: true,
  }))) return;
  clearTimeout(saveTimer);
  selfWrite = true;
  await store.clear();
  await clearWallpapers().catch(() => {});
  await removeEngine().catch(() => {});
  location.reload();
}
async function importBackup(file) {
  let plan;
  try {
    plan = await parseBackupFile(file);
  } catch (err) {
    uiAlert({ title: 'Can’t import this backup', message: err?.message || 'That file isn’t a valid Lumina Tab backup.' });
    return;
  }

  const s = plan.summary;
  const appTotal = s.splitModes ? s.profileApps : s.sharedApps;
  const lines = [
    `• ${s.profiles} mode${s.profiles === 1 ? '' : 's'} (${s.splitModes ? 'separate setups' : 'shared setup'})`,
    `• ${appTotal} dock app${appTotal === 1 ? '' : 's'}, ${s.widgets} widget${s.widgets === 1 ? '' : 's'}, ${s.presets} custom preset${s.presets === 1 ? '' : 's'}`,
    `• ${s.notes} note${s.notes === 1 ? '' : 's'}, ${s.customIcons} custom icon${s.customIcons === 1 ? '' : 's'}`,
    plan.kind === 'zip-v2'
      ? `• ${s.wallpapers} wallpaper${s.wallpapers === 1 ? '' : 's'} with framing & depth data`
      : '• Legacy JSON backup (existing wallpapers on this device are kept)',
    '',
    'Restoring will replace your current Lumina Tab setup. Connected service logins (Pinterest, GitLab, Jira) stay signed in; Events calendar links must be reconnected.',
  ];

  const ok = await uiConfirm({
    title: 'Restore this backup?',
    message: lines.join('\n'),
    confirmLabel: 'Restore backup',
    danger: true,
  });
  if (!ok) return;

  clearTimeout(saveTimer);
  selfWrite = true;
  try {
    await applyBackupPlan(plan, { store, listWallpapers, putWallpaper, clearWallpapers });
    location.reload();
  } catch (err) {
    selfWrite = false;
    uiAlert({
      title: 'Restore failed — original data kept',
      message: `${err?.message || 'An error occurred while writing the backup.'} Your previous Lumina Tab setup was restored cleanly.`,
    });
  }
}

function initSettings() {
  settingsUI = buildSettings($('#settingsBody'), SETTINGS, {
    settings: () => state.settings,
    save,
    openSections: () => [],
    setOpenSections: (ids) => { if (ids?.includes('about') && releasesState.status === 'idle') loadReleases(); },
  });
  syncAdvanced();
}
function syncAdvanced() {
  const minEl = $('#minimalMode');
  if (minEl) minEl.checked = !!state.settings.minimalMode;
  sdlg.classList.toggle('minimal-mode', !!state.settings.minimalMode);
  // With separate setups, show a concise inline mode indicator in the header.
  const showMode = !!state.settings.splitModes && modesOn();
  const chip = $('#spMode');
  if (chip) {
    chip.hidden = !showMode;
    chip.textContent = `Mode: ${profile().name}`;
    chip.title = `Editing settings for ${profile().name} mode`;
  }
}

// Instant undo snapshot for widget preset application (scoped to the exact profile or shared setup).
let lastPresetUndo = null;
let undoToastTimer = null;

function showPresetUndoToast(presetName, mode) {
  document.getElementById('presetUndoToast')?.remove();
  clearTimeout(undoToastTimer);
  if (!lastPresetUndo) return;
  const el = document.createElement('div');
  el.id = 'presetUndoToast';
  el.className = 'lum-toast';
  el.setAttribute('role', 'status');
  const txt = document.createElement('span');
  txt.textContent = mode === 'append'
    ? `Added “${presetName}” widgets`
    : `Applied “${presetName}” preset`;
  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'btn sm primary';
  undoBtn.textContent = 'Undo';
  undoBtn.addEventListener('click', () => {
    const snap = lastPresetUndo;
    if (!snap) { el.remove(); return; }
    const targetSetup = snap.scopeId === 'shared'
      ? state.shared
      : state.profiles.find((p) => p.id === snap.scopeId);
    if (!targetSetup) { el.remove(); return; }
    const targetSettings = snap.scopeId === 'shared' || snap.scopeId === state.activeProfile
      ? state.settings
      : (state.modeSettings?.[snap.scopeId] || null);
    restoreWidgetsSnapshot(snap, targetSetup, targetSettings);
    lastPresetUndo = null;
    clearTimeout(undoToastTimer);
    el.remove();
    applyWidgetsShown();
    save();
    widgets.reset();
    settingsUI.refresh();
  });
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'lum-toast-x';
  closeBtn.setAttribute('aria-label', 'Dismiss');
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
  closeBtn.addEventListener('click', () => { clearTimeout(undoToastTimer); el.remove(); });
  el.append(txt, undoBtn, closeBtn);
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  undoToastTimer = setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); }, 14000);
}

function promptPresetAction(preset, existingCount, scopeLabel) {
  ensureDialogStyle();
  const info = describePreset(preset, WIDGET_TYPES);
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'ui-pop preset-confirm-dialog';
    d.setAttribute('aria-labelledby', 'pcTitle');
    const title = document.createElement('h3');
    title.id = 'pcTitle';
    title.textContent = existingCount > 0 ? `Apply “${info.name}” preset?` : `Add “${info.name}” preset`;
    const msg = document.createElement('p');
    msg.textContent = existingCount > 0
      ? `You currently have ${existingCount} widget${existingCount === 1 ? '' : 's'} in ${scopeLabel}. Replacing will remove your current widgets (you can undo right after).`
      : `Adds ${info.total} widget${info.total === 1 ? '' : 's'} to ${scopeLabel}.`;

    const preview = document.createElement('div');
    preview.className = 'pc-preview';
    for (const w of info.supported) {
      const chip = document.createElement('span');
      chip.className = 'pc-chip';
      chip.textContent = `${w.name} (${w.size})`;
      preview.append(chip);
    }
    if (info.skipped.length) {
      const warn = document.createElement('div');
      warn.className = 'pc-warn';
      warn.textContent = `Unavailable widgets skipped: ${info.skipped.join(', ')}`;
      preview.append(warn);
    }

    const actions = document.createElement('div');
    actions.className = 'ui-actions pc-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'ui-cancel';
    cancel.textContent = 'Cancel';
    const finish = (v) => { result = v; d.close(); };
    let result = 'cancel';
    cancel.addEventListener('click', () => finish('cancel'));
    actions.append(cancel);

    if (existingCount > 0) {
      const appendBtn = document.createElement('button');
      appendBtn.type = 'button';
      appendBtn.className = 'ui-append';
      appendBtn.textContent = 'Add to current';
      appendBtn.addEventListener('click', () => finish('append'));
      const replaceBtn = document.createElement('button');
      replaceBtn.type = 'button';
      replaceBtn.className = 'ui-ok danger';
      replaceBtn.textContent = 'Replace current';
      replaceBtn.addEventListener('click', () => finish('replace'));
      actions.append(appendBtn, replaceBtn);
    } else {
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'ui-ok';
      okBtn.textContent = 'Apply preset';
      okBtn.addEventListener('click', () => finish('replace'));
      actions.append(okBtn);
    }

    d.addEventListener('click', (e) => { if (e.target === d) finish('cancel'); });
    d.addEventListener('close', () => { d.remove(); resolve(result); });
    d.append(title, msg, preview, actions);
    document.body.append(d);
    d.showModal();
    cancel.focus(); // Safe default: never accidentally destroy widgets on Enter
  });
}

async function applyWidgetPreset(preset) {
  const targetSetup = setup();
  const scopeId = state.settings.splitModes ? profile().id : 'shared';
  const scopeLabel = scopeId === 'shared' ? 'your shared widget setup' : `${profile().name} mode`;
  const existingCount = Array.isArray(targetSetup.widgets) ? targetSetup.widgets.length : 0;

  const choice = await promptPresetAction(preset, existingCount, scopeLabel);
  if (choice === 'cancel') return;

  lastPresetUndo = snapshotWidgets(targetSetup, state.settings, scopeId);
  try {
    const res = applyPreset(preset, {
      setupObj: targetSetup,
      settingsObj: state.settings,
      widgetTypes: WIDGET_TYPES,
      gridMetrics: { ...widgets.getGridMetrics(), innerWidth, innerHeight },
      mode: choice,
    });
    applyWidgetsShown();
    save();
    widgets.reset();
    settingsUI.refresh();
    showPresetUndoToast(preset.name, choice);
    if (res.skipped.length) {
      uiAlert({
        title: 'Preset applied with adjustments',
        message: `Some unavailable widget types were skipped: ${[...new Set(res.skipped)].join(', ')}.`,
      });
    }
  } catch (err) {
    lastPresetUndo = null;
    uiAlert({ title: 'Could not apply preset', message: err?.message || 'Invalid widget preset.' });
  }
}

async function saveCurrentPreset() {
  const name = await uiPrompt({
    title: 'Save widget preset',
    message: 'Save the current widget layout and settings as a reusable preset.',
    placeholder: 'Preset name',
    confirmLabel: 'Save preset',
  });
  if (!name || !name.trim()) return;
  try {
    const preset = createCustomPreset(name, setup().widgets || [], state.settings.widgetsShown !== false, widgets.getGridMetrics());
    state.presets = [...(state.presets || []), preset];
    save();
    settingsUI.refresh();
    if (addSheet.open) renderWidgetCards();
  } catch (err) {
    uiAlert({ title: 'Could not save preset', message: err?.message || 'Please enter a valid preset name.' });
  }
}

function renderPresetBox(box) {
  if (!box) return;
  box.innerHTML = '';

  const activeWidgets = Array.isArray(setup().widgets) ? setup().widgets : [];
  const scopeLabel = (modesOn() && state.settings.splitModes) ? `${profile().name} mode` : 'Shared setup';

  // Active widgets overview bar
  const summary = document.createElement('div');
  summary.className = 'preset-summary';
  const sumText = document.createElement('div');
  sumText.className = 'preset-summary-text';
  const sumTitle = document.createElement('div');
  sumTitle.className = 's-title';
  sumTitle.textContent = `${activeWidgets.length} active widget${activeWidgets.length === 1 ? '' : 's'}`;
  const sumMeta = document.createElement('div');
  sumMeta.className = 's-hint';
  sumMeta.textContent = scopeLabel;
  sumText.append(sumTitle, sumMeta);
  const sumActions = document.createElement('div');
  sumActions.className = 'preset-summary-actions';
  const addWBtn = document.createElement('button');
  addWBtn.type = 'button';
  addWBtn.className = 'btn sm ghost';
  addWBtn.textContent = '+ Add widget';
  addWBtn.addEventListener('click', () => { closeSettings(); openAddSheet('widgets'); });
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn sm primary';
  saveBtn.textContent = 'Save current';
  saveBtn.disabled = activeWidgets.length === 0;
  if (activeWidgets.length === 0) saveBtn.title = 'Add at least one widget to save a preset';
  saveBtn.addEventListener('click', () => saveCurrentPreset());
  sumActions.append(addWBtn, saveBtn);
  summary.append(sumText, sumActions);
  box.append(summary);

  const renderGroup = (heading, items, emptyText = '') => {
    const group = document.createElement('div');
    group.className = 'preset-group';
    const lbl = document.createElement('div');
    lbl.className = 'preset-group-label';
    lbl.textContent = heading;
    group.append(lbl);
    if (!items.length) {
      if (emptyText) {
        const empty = document.createElement('div');
        empty.className = 'preset-empty';
        empty.textContent = emptyText;
        group.append(empty);
      }
      box.append(group);
      return;
    }
    const list = document.createElement('div');
    list.className = 'preset-list';
    for (const p of items) {
      const row = document.createElement('div');
      row.className = 'preset-item';
      const info = document.createElement('div');
      info.className = 'preset-info';
      const nameEl = document.createElement('span');
      nameEl.className = 'preset-name';
      nameEl.textContent = p.name;
      const meta = document.createElement('div');
      meta.className = 'preset-meta';
      meta.textContent = p.description || `${(p.widgets || []).length} widget${(p.widgets || []).length === 1 ? '' : 's'}`;
      info.append(nameEl, meta);

      const actions = document.createElement('div');
      actions.className = 'preset-actions';
      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'btn sm ghost';
      applyBtn.textContent = 'Apply';
      applyBtn.addEventListener('click', () => applyWidgetPreset(p));
      actions.append(applyBtn);

      if (!p.builtIn) {
        const renBtn = document.createElement('button');
        renBtn.type = 'button';
        renBtn.className = 'btn sm ghost';
        renBtn.textContent = 'Rename';
        renBtn.addEventListener('click', async () => {
          const next = await uiPrompt({
            title: 'Rename preset',
            value: p.name,
            placeholder: 'Preset name',
            confirmLabel: 'Rename',
          });
          if (!next || !next.trim()) return;
          try {
            renameCustomPreset(state.presets, p.id, next);
            save();
            settingsUI.refresh();
            if (addSheet.open) renderWidgetCards();
          } catch (err) {
            uiAlert({ title: 'Could not rename preset', message: err?.message || 'Invalid name.' });
          }
        });
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn sm danger-ghost';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', async () => {
          const ok = await uiConfirm({
            title: `Delete “${p.name}”?`,
            message: 'This removes the saved preset. Widgets currently on your page stay untouched.',
            confirmLabel: 'Delete preset',
            danger: true,
          });
          if (!ok) return;
          state.presets = deleteCustomPreset(state.presets, p.id);
          save();
          settingsUI.refresh();
          if (addSheet.open) renderWidgetCards();
        });
        actions.append(renBtn, delBtn);
      }
      row.append(info, actions);
      list.append(row);
    }
    group.append(list);
    box.append(group);
  };

  renderGroup('Built-in presets', BUILTIN_PRESETS);
  renderGroup('Saved presets', state.presets || [], 'No saved presets yet. Arrange your widgets and click “Save current”.');
}
$('#minimalMode').addEventListener('change', () => {
  state.settings.minimalMode = $('#minimalMode').checked;
  save(); syncAdvanced();
});

/* open / close: slides in from the right, slides back out; outside click closes */
function openSettings() {
  if (sdlg.open) return;
  setDrawer(false);
  settingsUI.refresh();
  if ($('.s-section[data-id="about"].open') && releasesState.status === 'idle') loadReleases();
  sdlg.show();
  requestAnimationFrame(() => requestAnimationFrame(() => sdlg.classList.add('in')));
}
function closeSettings() {
  if (!sdlg.open || !sdlg.classList.contains('in')) return;
  sdlg.classList.remove('in');
  const done = () => { if (!sdlg.classList.contains('in')) sdlg.close(); };
  sdlg.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 480);
}
$('#settingsBtn').addEventListener('click', () => (sdlg.open && sdlg.classList.contains('in') ? closeSettings() : openSettings()));
$('#settingsClose').addEventListener('click', closeSettings);
document.addEventListener('pointerdown', (e) => {
  if (!sdlg.open) return;
  const t = e.target;
  if (sdlg.contains(t) || t.closest('#settingsBtn') || t.closest('dialog[open]:not(#settingsDialog)') || t.closest('#menu') || t.closest('.mode-icon-pop')) return;
  if (!$('#engineOverlay').hidden) return;
  closeSettings();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sdlg.open && !document.querySelector('dialog[open]:not(#settingsDialog), .mode-icon-pop')) closeSettings();
});

// Icons come from js/icon-library.js. Saved icon keys from the earlier picker still resolve there.
function modeIconHtml(p) {
  if (p.icon?.startsWith('data:')) return `<img class="mode-img" alt="" src="${p.icon}">`;
  if (p.icon && libIconSvg(p.icon)) return libIconSvg(p.icon);
  return modeMeta(p.id)?.icon || EXTRA_MODE_ICON;
}
/** A small, square-cropped picture for a mode icon, stored with the mode (not the wallpaper store). */
function modeIconFromFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Pick an image file'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = 64, c = document.createElement('canvas');
      c.width = c.height = s;
      const k = Math.max(s / img.naturalWidth, s / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      c.getContext('2d').drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read')); };
    img.src = url;
  });
}

function renderModeList() {
  const box = $('#modeList');
  if (!box) return;
  box.innerHTML = '';
  for (const p of state.profiles) {
    const row = document.createElement('div');
    row.className = 'mode-row';
    const icon = document.createElement('button');
    icon.type = 'button'; icon.className = 'mode-icon-btn'; icon.title = 'Change this mode’s icon';
    icon.setAttribute('aria-label', `Change the icon for ${p.name}`);
    icon.innerHTML = modeIconHtml(p);
    icon.addEventListener('click', () => openModeIconPicker(p, icon));
    const input = document.createElement('input');
    input.type = 'text'; input.className = 's-input'; input.maxLength = 16; input.value = p.name;
    input.setAttribute('aria-label', 'Mode name');
    input.addEventListener('change', () => { p.name = input.value.trim() || 'Mode'; save(); renderProfiles(); settingsUI.refresh(); });
    row.append(icon, input);
    const canDelete = state.profiles.length > 1;
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn sm danger-ghost'; del.textContent = 'Delete';
    del.disabled = !canDelete;
    if (!canDelete) del.title = 'At least one mode is required';
    del.addEventListener('click', async () => {
      if (state.profiles.length <= 1) return;
      if (!(await uiConfirm({ title: `Delete “${p.name}”?`, message: `${p.apps.length ? `Its ${p.apps.length} app${p.apps.length === 1 ? '' : 's'} and widgets are` : 'Its widgets are'} deleted too. Your wallpapers, collections, and other modes aren’t affected.`, confirmLabel: 'Delete mode', danger: true }))) return;
      const fallback = state.profiles.find((x) => x.id !== p.id);
      if (state.activeProfile === p.id && fallback) await switchMode(fallback.id);
      state.profiles = state.profiles.filter((x) => x !== p);
      delete state.modeSettings?.[p.id];
      const staleIcons = (p.apps || []).filter((a) => !isIconReferenced(a.id)).map((a) => 'icon:' + a.id);
      if (staleIcons.length) await store.remove(staleIcons);
      save(); renderProfiles(); settingsUI.refresh();
    });
    row.append(del);
    box.append(row);
  }
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'btn sm ghost';
  add.textContent = 'Add a mode';
  add.addEventListener('click', () => {
    const id = 'm_' + uid();
    const n = state.profiles.length + 1;
    state.profiles.push({
      id,
      name: `Mode ${n}`,
      apps: [],
      wallpaper: 'lumina-alpine-night',
      widgets: [],
      slideshow: makeDefaultSlideshow(state.wallCollections[0]?.id || DEFAULT_COLLECTION_ID, 'collection'),
      hasSeparate: !!state.settings.splitModes,
    });
    if (state.settings.splitModes) state.modeSettings[id] = { ...state.settings };
    save(); renderProfiles(); settingsUI.refresh();
    box.querySelector('.mode-row:last-of-type input')?.select();
  });
  box.append(add);
}

/* ============================ wallpaper ============================ */

// Built-in wallpapers. fg: a cut-out picture drawn over the clock; mask: the same photo again,
// cut to the mask's shape (white = in front of the clock).
// Lumina Tab v1.1.0 original default collection ("Lumina Horizon"):
// Built-in wallpaper definitions, capabilities, and reviewed presets live in js/wallpaper-catalog.js.
const LEGACY_BUILTINS = CATALOG_LEGACY_BUILTINS;
const DEFAULT_CLOCK_TOP = 14; // vh
let currentWallRec = null;    // the saved record of the wallpaper on screen (null = built-in)

// The mode's own position, else the one saved with its wallpaper.
function currentClockTop() {
  const p = profile();
  const id = wallKey(p);
  const own = p.wallClocks?.[id]?.top;
  if (own != null) return own;
  if (!BUILTINS[id] && currentWallRec) return currentWallRec.clockTop ?? DEFAULT_CLOCK_TOP;
  const b = BUILTINS[id];
  if (b?.clockTop != null) return b.clockTop;
  if (id === 'builtin' && state.settings.builtinClockTop != null) return state.settings.builtinClockTop;
  return DEFAULT_CLOCK_TOP;
}
// A wallpaper you haven't adjusted yet uses the fade it was saved with.
function tuneUnsavedWallClock() {
  const p = profile();
  const id = wallKey(p);
  if (p.wallClocks?.[id] || !currentWallRec || currentWallRec.clockFade == null) return;
  state.settings.clockFade = currentWallRec.clockFade;
  applyClockColor();
}
// The clock's spot is a % of the wallpaper's height, not the window's. The wallpaper fills the
// window and is cropped to fit, so on a wider or taller screen (a 16:10 laptop vs a 16:9 monitor)
// the hills land at a different height in the window. Measuring from the picture keeps the clock
// in the same place in the scene on every screen, and its size follows the picture too.
// Sideways position, in % of the window's width (0 = centred). Saved with the wallpaper, like `top`.
function currentClockX() {
  const p = profile();
  return p.wallClocks?.[wallKey(p)]?.left ?? 0;
}
function applyClockX(v = currentClockX()) {
  document.documentElement.style.setProperty('--clock-x', v + 'vw');
}
function applyClockTop(v = currentClockTop()) {
  const root = document.documentElement.style;
  applyClockX();
  // Use the active media element's natural dimensions (fixes video wallpapers reading a stale hidden <img>).
  const media = shownWallKind === 'video' ? wallVideo : wallBg;
  const iw = shownWallKind === 'video' ? (media?.videoWidth || 0) : (media?.naturalWidth || 0);
  const ih = shownWallKind === 'video' ? (media?.videoHeight || 0) : (media?.naturalHeight || 0);
  const W = innerWidth, H = innerHeight;
  if (!iw || !ih) { root.setProperty('--clock-top', v + 'vh'); root.removeProperty('--wall-h'); return; }
  const dh = ih * Math.max(W / iw, H / ih);   // the picture's height on screen (object-fit: cover)
  const fy = parseFloat(document.documentElement.style.getPropertyValue('--wall-pos').split(' ')[1]) / 100;
  const y = (H - dh) * (isNaN(fy) ? 0.42 : fy); // how far it's shifted up (object-position: 50% 42%, or the photo's framing)
  root.setProperty('--clock-top', (y + (v / 100) * dh) + 'px');
  root.setProperty('--wall-h', dh + 'px');
}
addEventListener('resize', () => applyClockTop());
const FALLBACK_WALL_ID = 'lumina-alpine-night';
const wallBg = $('#wallBg'), wallFg = $('#wallFg'), wallVideo = $('#wallVideo'), wallHtml = $('#wallHtml');
const contrastCache = new ContrastCache(64);
let lastAutoContrast = { tone: 'white', treatment: 'none', contrast: 12 };

function currentWallpaperMeta() {
  const id = profile()?.wallpaper || FALLBACK_WALL_ID;
  const rec = currentWallRec && currentWallRec.id === id ? currentWallRec : null;
  return getWallpaperMeta(id, rec);
}
function currentWallpaperHasDepth() {
  return !!currentWallpaperMeta().capabilities.hasDepth;
}
let shownWall = null;
let shownWallKind = 'photo';
let wallTurn = 0;
let activeVideoUrl = null;
const WALL_CACHE_MAX = 5;
const wallCache = new Map(); // id -> { rec, bgUrl, fgUrl, lightTop, lightBottom, palette }
const pendingRevoke = new Set();

function touchWallCache(id, entry) {
  if (wallCache.has(id)) wallCache.delete(id);
  wallCache.set(id, entry);
  while (wallCache.size > WALL_CACHE_MAX) {
    const [oldId, old] = wallCache.entries().next().value;
    wallCache.delete(oldId);
    if (oldId !== shownWall) {
      if (old.bgUrl) pendingRevoke.add(old.bgUrl);
      if (old.fgUrl) pendingRevoke.add(old.fgUrl);
    }
  }
}

function flushPendingRevokes(activeUrls = []) {
  const keep = new Set(activeUrls.filter(Boolean));
  if (wallBg?.src) keep.add(wallBg.src);
  if (wallFg?.src) keep.add(wallFg.src);
  if (wallVideo?.src) keep.add(wallVideo.src);
  if (activeVideoUrl) keep.add(activeVideoUrl);
  for (const g of document.querySelectorAll('.wall-ghost')) {
    if (g.src) keep.add(g.src);
  }
  for (const entry of wallCache.values()) {
    if (entry.bgUrl) keep.add(entry.bgUrl);
    if (entry.fgUrl) keep.add(entry.fgUrl);
  }
  for (const url of pendingRevoke) {
    if (!keep.has(url)) {
      URL.revokeObjectURL(url);
      pendingRevoke.delete(url);
    }
  }
}

function stopLiveLayers() {
  if (wallVideo) {
    wallVideo.pause();
    wallVideo.classList.remove('ready');
    wallVideo.classList.add('none');
    if (wallVideo.hasAttribute('src')) {
      wallVideo.removeAttribute('src');
      try { wallVideo.load(); } catch { /* ignore */ }
    }
    activeVideoUrl = null;
  }
  if (wallHtml) {
    wallHtml.classList.remove('ready');
    wallHtml.classList.add('none');
    if (wallHtml.srcdoc) wallHtml.srcdoc = '';
  }
}

function syncVideoPlayback() {
  if (!wallVideo || shownWallKind !== 'video' || wallVideo.classList.contains('none')) return;
  if (document.hidden) {
    wallVideo.pause();
  } else {
    wallVideo.play().catch(() => {});
  }
}

function loadImg(el, src) {
  if (!el || !src) return Promise.resolve(false);
  if (el.getAttribute('src') === src && el.complete && el.naturalWidth > 0) {
    return el.decode().catch(() => {}).then(() => el.naturalWidth > 0);
  }
  const reqId = (el._loadSeq = (el._loadSeq || 0) + 1);
  return new Promise((resolve) => {
    const done = (ok) => {
      if (el._loadSeq !== reqId) { resolve(false); return; }
      el.onload = null;
      el.onerror = null;
      if (!ok) { resolve(false); return; }
      el.decode().catch(() => {}).then(() => resolve(el._loadSeq === reqId && el.naturalWidth > 0));
    };
    el.onload = () => done(true);
    el.onerror = () => done(false);
    // Force reload when retrying the same URL after a broken decode.
    if (el.getAttribute('src') === src && el.complete && el.naturalWidth === 0) {
      el.removeAttribute('src');
    }
    el.src = src;
  });
}

function loadVideo(el, src) {
  if (!el || !src) return Promise.resolve(false);
  const reqId = (el._loadSeq = (el._loadSeq || 0) + 1);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      el.onloadeddata = null;
      el.onerror = null;
      resolve(el._loadSeq === reqId && ok);
    };
    const timer = setTimeout(() => finish(el.readyState >= 2), 6000);
    el.onloadeddata = () => finish(true);
    el.onerror = () => finish(false);
    el.muted = true;
    el.loop = true;
    el.playsInline = true;
    el.src = src;
    try { el.load(); } catch { finish(false); }
  });
}

// Guard against post-load media eviction / renderer discard leaving an empty background.
let wallRecovering = false;
function isActiveWallHealthy() {
  if (!shownWall) return false;
  if (shownWallKind === 'video') {
    return !!(wallVideo && !wallVideo.classList.contains('none') && wallVideo.src && !wallVideo.error);
  }
  if (shownWallKind === 'html') {
    return !!(wallHtml && !wallHtml.classList.contains('none') && wallHtml.srcdoc);
  }
  return !!(wallBg && wallBg.complete && wallBg.naturalWidth > 0 && wallBg.classList.contains('ready'));
}
async function verifyActiveWallpaper() {
  if (wallRecovering || !state) return;
  if (isActiveWallHealthy()) {
    syncVideoPlayback();
    return;
  }
  wallRecovering = true;
  try {
    note('Active wallpaper missing or unloaded; restoring', { shownWall, shownWallKind });
    const badId = shownWall;
    if (badId && wallCache.has(badId)) {
      const old = wallCache.get(badId);
      wallCache.delete(badId);
      if (old.bgUrl) pendingRevoke.add(old.bgUrl);
      if (old.fgUrl) pendingRevoke.add(old.fgUrl);
    }
    shownWall = null;
    await applyWallpaper();
  } finally {
    wallRecovering = false;
  }
}
if (wallBg) {
  wallBg.addEventListener('error', () => {
    if (shownWall && shownWall !== FALLBACK_WALL_ID && (shownWallKind === 'photo' || shownWallKind === 'animated')) {
      note('Wallpaper image error; falling back', { shownWall });
      verifyActiveWallpaper();
    }
  });
}
if (wallVideo) {
  wallVideo.addEventListener('error', () => {
    if (shownWallKind === 'video' && !wallVideo.classList.contains('none')) {
      note('Wallpaper video error; falling back', { shownWall });
      verifyActiveWallpaper();
    }
  });
}
addEventListener('pageshow', (e) => { if (e.persisted) verifyActiveWallpaper(); });

const idleWork = (fn) => (typeof requestIdleCallback === 'function'
  ? requestIdleCallback(fn, { timeout: 200 })
  : setTimeout(fn, 32));

// Text that sits right on the wallpaper (date, clock, "Keep watching") adapts using region-aware
// luminance & variance analysis behind the actual clock position and size (cached, never per-frame).
function readWallBrightness(id = shownWall, force = false) {
  try {
    if (!id) return;
    if (shownWallKind === 'html') {
      lastAutoContrast = { tone: 'white', treatment: 'soft', contrast: 8 };
      document.body.classList.toggle('wall-light-top', false);
      document.body.classList.toggle('wall-light-bottom', false);
      applyClockColor();
      return;
    }
    const media = shownWallKind === 'video' ? wallVideo : wallBg;
    const pos = document.documentElement.style.getPropertyValue('--wall-pos').split(' ');
    const posX = parseFloat(pos[0]) || 50;
    const posY = parseFloat(pos[1]) || 42;
    const zoom = (parseFloat(document.documentElement.style.getPropertyValue('--wall-zoom')) || 1) * 100;
    const top = currentClockTop();
    const left = currentClockX();
    const scale = state.settings.clockScale ?? 100;
    const cacheKey = contrastCacheKey(id, { top, left, scale, posX, posY, zoom });

    let result = !force ? contrastCache.get(cacheKey) : null;
    if (!result) {
      const band = estimateClockBand({ topPct: top, leftVw: left, scalePct: scale });
      const fgEl = shownWallKind === 'photo' && !wallFg.classList.contains('none') && !document.body.classList.contains('clock-normal')
        ? wallFg
        : null;
      result = sampleMediaContrast(media, {
        posX, posY, zoom, fgEl, band, viewW: innerWidth, viewH: innerHeight,
      });
      if (!result) return;
      contrastCache.set(cacheKey, result);
    }
    lastAutoContrast = result.clock;
    if (wallPalette.length) lastAdaptiveTheme = deriveAdaptiveClockColor(wallPalette, lastAutoContrast);
    const lightTop = result.clock.tone === 'dark';
    document.body.classList.toggle('wall-light-top', lightTop);
    document.body.classList.toggle('wall-light-bottom', !!result.lightBottom);
    applyClockColor();
  } catch { /* unreadable media (e.g. tainted frame): keep safe default white text */ }
}
// Five colours taken from the wallpaper, for the clock's colour choices.
// Picked by how much of the picture they cover (more vivid counts more), kept apart from each
// other, and lifted to a readable brightness.
let wallPalette = [];
function readWallPalette(id = shownWall) {
  const cached = id ? wallCache.get(id) : null;
  if (cached?.palette) {
    wallPalette = cached.palette;
  } else {
    const src = shownWallKind === 'video' ? wallVideo : wallBg;
    wallPalette = pictureColors(src);
    if (cached) cached.palette = wallPalette;
  }
  // Derive iPhone Lock Screen–inspired harmonious adaptive gradient from the wallpaper palette & clock region contrast.
  lastAdaptiveTheme = deriveAdaptiveClockColor(wallPalette, lastAutoContrast);
  applyClockColor();
  if (sdlg.open) settingsUI.refresh();
}

/** The clock's fill for a chosen swatch or custom color (null for auto/light/dark). */
function clockFill() {
  const c = state.settings.clockColor || 'auto';
  return clockFillFor(c === 'auto' ? 'default' : c, wallPalette, state.settings.clockCustom);
}
/** The effective tone showing: 'white', 'dark', or a colour choice ('w0'–'w4', 'custom').
    'auto' / legacy 'default' follows region-aware contrast analysis behind the clock. */
function clockTone() {
  const c = state.settings.clockColor || 'auto';
  const autoTone = document.body.classList.contains('wall-light-top') ? 'dark' : 'white';
  if (c === 'white' || c === 'dark') return c;
  if (c === 'auto' || c === 'default' || state.settings.clockMini) return autoTone;
  return c;
}
function effectiveClockTreatment() {
  const pref = state.settings.clockTreatment || 'auto';
  if (pref !== 'auto') return pref;
  const meta = currentWallpaperMeta();
  if (meta?.preset?.clockTreatment && meta.preset.clockTreatment !== 'auto') {
    // Allow measured strong complexity to elevate 'soft'/'none' for readability, never downgrade.
    if (lastAutoContrast?.treatment === 'strong') return 'strong';
    return meta.preset.clockTreatment;
  }
  return lastAutoContrast?.treatment || 'soft';
}
let lastAdaptiveTheme = null;
function applyClockColor() {
  const c = state.settings.clockColor || 'auto';
  const isAuto = (c === 'auto' || c === 'default') && !state.settings.clockMini;
  const tone = clockTone();
  const root = document.documentElement.style;

  if (isAuto && lastAdaptiveTheme && !lastAdaptiveTheme.monochrome) {
    document.body.classList.add('clock-adaptive');
    document.body.classList.remove('clock-tint');
    document.body.classList.toggle('clock-dark', lastAdaptiveTheme.polarity === 'dark');
    root.setProperty('--clock-ad-top', lastAdaptiveTheme.topColor);
    root.setProperty('--clock-ad-mid', lastAdaptiveTheme.midColor);
    root.setProperty('--clock-ad-bot', lastAdaptiveTheme.bottomColor);
    root.setProperty('--clock-ad-glow', lastAdaptiveTheme.glowColor);
    root.setProperty('--clock-ad-date', lastAdaptiveTheme.dateColor);
  } else {
    document.body.classList.remove('clock-adaptive');
    const fill = tone === 'white' || tone === 'dark' ? null : clockFill();
    document.body.classList.toggle('clock-tint', !!fill);
    document.body.classList.toggle('clock-dark', tone === 'dark'); // clock, date and weather
    if (fill) root.setProperty('--clock-fill', fill);
  }
  document.body.dataset.clockTreatment = effectiveClockTreatment();
  const fade = (state.settings.clockFade ?? 0) / 100;
  document.body.classList.toggle('clock-fade-off', !fade);
  root.setProperty('--clock-fade', fade);
}

function renderClockColors(el) {
  const st = state.settings;
  const mini = !!st.clockMini;
  const rawChoice = !st.clockColor || st.clockColor === 'default' ? 'auto' : st.clockColor;
  const adaptiveSw = lastAdaptiveTheme && !lastAdaptiveTheme.monochrome
    ? `linear-gradient(to bottom, ${lastAdaptiveTheme.topColor}, ${lastAdaptiveTheme.bottomColor})`
    : 'linear-gradient(135deg, #f4f8f9 50%, #181e22 50%)';
  const autoLabel = lastAdaptiveTheme && !lastAdaptiveTheme.monochrome
    ? 'Auto (Adaptive)'
    : (document.body.classList.contains('wall-light-top') ? 'Auto (Dark)' : 'Auto (Light)');
  const opts = [
    { id: 'auto', label: `${autoLabel} — harmonious colour adapted to your wallpaper`, bg: adaptiveSw, auto: true },
    ...BASE_SWATCHES.map((o) => ({ ...o, label: o.id === 'white' ? 'Light' : 'Dark' })),
    ...wallPalette.map((c, i) => ({ id: 'w' + i, label: `From the wallpaper (${c})`, bg: swatchBg(c) })),
  ];
  const modeText = rawChoice === 'auto'
    ? autoLabel
    : rawChoice === 'white'
      ? 'Light'
      : rawChoice === 'dark'
        ? 'Dark'
        : rawChoice === 'custom'
          ? 'Custom'
          : 'Wallpaper swatch';
  el.innerHTML = `<div class="s-label"><div class="s-title">Colour · <span class="cc-mode-tag"></span></div><div class="s-hint">${mini ? 'Auto, Light or Dark in the top bar' : 'Auto adapts to the scene behind the clock; manual choices always override'}</div></div><div class="cc-row" role="radiogroup" aria-label="Clock colour"></div>`;
  el.querySelector('.cc-mode-tag').textContent = modeText;
  const row = el.querySelector('.cc-row');
  const mark = () => {
    const active = !st.clockColor || st.clockColor === 'default' ? 'auto' : st.clockColor;
    row.querySelectorAll('.cc-swatch').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === active)));
  };
  const pick = (id) => {
    st.clockColor = id;
    applyClockColor();
    save();
    mark();
    const tag = el.querySelector('.cc-mode-tag');
    if (tag) {
      tag.textContent = id === 'auto' ? autoLabel : id === 'white' ? 'Light' : id === 'dark' ? 'Dark' : id === 'custom' ? 'Custom' : 'Wallpaper swatch';
    }
  };
  for (const o of opts) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cc-swatch' + (o.auto ? ' cc-auto' : ''); b.dataset.id = o.id; b.title = o.label;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', o.label);
    b.style.background = o.bg;
    if (o.auto) b.textContent = 'A';
    b.addEventListener('click', () => pick(o.id));
    if (mini && !['auto', 'white', 'dark'].includes(o.id)) { b.disabled = true; b.classList.add('off'); }
    row.append(b);
  }
  const lab = document.createElement('label');
  lab.className = 'cc-swatch cc-custom'; lab.dataset.id = 'custom'; lab.title = 'Pick your own colour';
  lab.setAttribute('role', 'radio');
  lab.style.setProperty('--cc', st.clockCustom || '#ffb36b');
  const inp = Object.assign(document.createElement('input'), { type: 'color', value: st.clockCustom || '#ffb36b' });
  inp.setAttribute('aria-label', 'Pick your own colour');
  inp.addEventListener('input', () => { st.clockCustom = inp.value; lab.style.setProperty('--cc', inp.value); pick('custom'); });
  inp.addEventListener('click', () => { if (st.clockColor !== 'custom') pick('custom'); });
  lab.append(inp);
  if (mini) { inp.disabled = true; lab.classList.add('off'); }
  row.append(lab);
  mark();
}

addEventListener('resize', () => { clearTimeout(readWallBrightness.t); readWallBrightness.t = setTimeout(readWallBrightness, 300); });

// Opening a new tab: the clock starts held (hidden, class="time clock-hold" in newtab.html) and
// rises only once it's in its real place: the wallpaper has loaded (its size sets the clock's spot
// and size, its brightness the colour) and the fonts are in. Showing it before then made it jump.
let clockShown = false;
function showClockFirst() {
  if (clockShown) return;
  clockShown = true;
  const time = $('.time');
  const fonts = document.fonts?.ready || Promise.resolve();
  Promise.race([fonts, wait(600)]).then(() => {
    applyClockTop();
    requestAnimationFrame(() => {
      time.classList.remove('clock-hold');
      time.style.animation = 'none'; // start the rise from the top now that it's visible
      void time.offsetWidth;
      time.style.animation = '';
    });
  });
}

// Same entrance as a new tab: the clock rises into its place for this picture.
function replayClockEntrance() {
  const time = $('.time');
  if (!time) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) {
    time.classList.add('clock-hold');
    void time.offsetWidth;
  }
  loadClock();
  tuneUnsavedWallClock();
  lastMinute = '';
  readWallBrightness();
  readWallPalette();
  applyTypeStyle();
  applyClockTop();
  if (sdlg.open) settingsUI.refresh();
  if (reduce) return;
  time.classList.remove('clock-hold');
  time.style.animation = 'none';
  void time.offsetWidth;
  time.style.animation = '';
}

// onShow runs as soon as the new picture starts showing; the promise settles once the blend is done.
// rise: wallpaper choice only. The clock keeps its old look until the crossfade, then rises in.
function waitGhostTransition(ghosts) {
  if (!ghosts.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(fallback);
      for (const g of ghosts) g.removeEventListener('transitionend', onEnd);
      resolve();
    };
    const onEnd = (e) => { if (e.propertyName === 'opacity') done(); };
    for (const g of ghosts) g.addEventListener('transitionend', onEnd);
    const fallback = setTimeout(done, 1250);
  });
}

async function applyWallpaper(onShow, { rise = false } = {}) {
  const turn = ++wallTurn;
  let id = profile().wallpaper || FALLBACK_WALL_ID;
  let pick = BUILTINS[id] || null;
  let rec = null;
  let kind = 'photo';
  let htmlDoc = null;
  let cached = wallCache.get(id);

  if (!pick) {
    if (cached?.rec) {
      rec = cached.rec;
      kind = rec.kind || 'photo';
      pick = { bg: cached.bgUrl, fg: cached.fgUrl };
      touchWallCache(id, cached);
      applyFraming(rec.framing);
    } else {
      try {
        const w = await getWallpaper(id);
        if (turn !== wallTurn) return;
        if (w?.bg) {
          rec = w;
          kind = w.kind || 'photo';
          if (kind === 'html') {
            cached = { rec: w, bgUrl: null, fgUrl: null };
            touchWallCache(id, cached);
            pick = { bg: null, fg: null };
          } else {
            const bgUrl = URL.createObjectURL(w.bg);
            const fgUrl = w.fg ? URL.createObjectURL(w.fg) : null;
            cached = { rec: w, bgUrl, fgUrl };
            touchWallCache(id, cached);
            pick = { bg: bgUrl, fg: fgUrl };
          }
          applyFraming(w.framing);
        } else {
          note('Wallpaper missing from IndexedDB; using fallback', { id });
          id = FALLBACK_WALL_ID;
          pick = BUILTINS[FALLBACK_WALL_ID] || BUILTINS.builtin;
          kind = 'photo';
        }
      } catch (err) {
        note('IndexedDB wallpaper read failed; using fallback', err);
        id = FALLBACK_WALL_ID;
        pick = BUILTINS[FALLBACK_WALL_ID] || BUILTINS.builtin;
        kind = 'photo';
      }
    }
  } else {
    kind = pick.kind || 'photo';
    if (!cached) { cached = { rec: null, bgUrl: null, fgUrl: null }; touchWallCache(id, cached); }
    else touchWallCache(id, cached);
  }
  if (!rec) applyFraming(null); // built-in pictures use their own framing, never a photo's
  currentWallRec = rec;
  if (!rise) tuneUnsavedWallClock();
  if (id === shownWall && kind === shownWallKind && isActiveWallHealthy()) {
    applyClockTop();
    syncVideoPlayback();
    onShow?.();
    return;
  }

  const first = shownWall === null;
  shownWall = id;
  shownWallKind = kind;
  document.querySelectorAll('.wall-ghost').forEach((g) => g.remove());

  // Crossfade ghost copy only when transitioning from a healthy image layer.
  const canGhost = !first && (wallBg.complete && wallBg.naturalWidth > 0 && !wallBg.classList.contains('none'));
  const ghosts = !canGhost ? [] : [wallBg, wallFg].filter((el) => !el.classList.contains('none')).map((el) => {
    const g = el.cloneNode();
    g.removeAttribute('id');
    g.classList.add('wall-ghost');
    el.after(g);
    return g;
  });
  await Promise.all(ghosts.map((g) => g.decode().catch(() => {})));
  if (turn !== wallTurn) { ghosts.forEach((g) => g.remove()); return; }

  // Stop any previously active live wallpaper before activating the next layer.
  if (kind !== 'video' && wallVideo) {
    wallVideo.pause();
    wallVideo.classList.remove('ready');
    wallVideo.classList.add('none');
    if (wallVideo.hasAttribute('src')) {
      wallVideo.removeAttribute('src');
      try { wallVideo.load(); } catch { /* ignore */ }
    }
    activeVideoUrl = null;
  }
  if (kind !== 'html' && wallHtml) {
    wallHtml.classList.remove('ready');
    wallHtml.classList.add('none');
    if (wallHtml.srcdoc) wallHtml.srcdoc = '';
  }

  let fgSrc = null;
  let loadedOk = false;

  if (kind === 'video') {
    wallBg.classList.remove('ready');
    wallBg.classList.add('none');
    wallFg.classList.remove('ready');
    wallFg.classList.add('none');
    activeVideoUrl = pick.bg;
    loadedOk = await loadVideo(wallVideo, pick.bg);
    if (turn !== wallTurn) { ghosts.forEach((g) => g.remove()); return; }
    if (loadedOk) {
      wallVideo.classList.remove('none');
      if (!document.hidden) wallVideo.play().catch(() => {});
    }
  } else if (kind === 'html') {
    wallBg.classList.remove('ready');
    wallBg.classList.add('none');
    wallFg.classList.remove('ready');
    wallFg.classList.add('none');
    try {
      const raw = await rec.bg.text();
      htmlDoc = buildSandboxedHtmlDoc(raw);
      if (turn !== wallTurn) { ghosts.forEach((g) => g.remove()); return; }
      wallHtml.srcdoc = htmlDoc;
      wallHtml.classList.remove('none');
      loadedOk = true;
    } catch (err) {
      note('HTML wallpaper load failed', err);
      loadedOk = false;
    }
  } else {
    wallBg.classList.remove('none');
    wallFg.classList.remove('ready');
    fgSrc = pick.fg || (pick.mask ? pick.bg : null);
    wallFg.style.webkitMaskImage = wallFg.style.maskImage = pick.mask ? `url("${pick.mask}")` : '';
    const [bgOk] = await Promise.all([
      loadImg(wallBg, pick.bg),
      fgSrc ? loadImg(wallFg, fgSrc) : Promise.resolve(true),
    ]);
    loadedOk = bgOk;
  }

  if (!loadedOk && id !== FALLBACK_WALL_ID) {
    // Safe fallback: never leave the user with an empty background.
    note('Wallpaper failed to load; falling back to default', { id, kind });
    stopLiveLayers();
    id = FALLBACK_WALL_ID;
    shownWall = id;
    shownWallKind = 'photo';
    pick = BUILTINS[FALLBACK_WALL_ID] || BUILTINS.builtin;
    fgSrc = pick.fg || null;
    applyFraming(null);
    wallBg.classList.remove('none');
    await Promise.all([
      loadImg(wallBg, pick.bg),
      fgSrc ? loadImg(wallFg, fgSrc) : Promise.resolve(true),
    ]);
  }
  if (turn !== wallTurn) { ghosts.forEach((g) => g.remove()); return; }

  wallFg.classList.toggle('none', !fgSrc || shownWallKind !== 'photo');
  const analyzeWall = () => {
    if (turn !== wallTurn) return;
    if (shownWallKind === 'photo' || shownWallKind === 'animated' || shownWallKind === 'video') {
      readWallBrightness(id);
      readWallPalette(id);
    } else {
      // Safe scrim-friendly default for sandboxed HTML live wallpapers.
      lastAutoContrast = { tone: 'white', treatment: 'soft', contrast: 8 };
      document.body.classList.toggle('wall-light-top', false);
      document.body.classList.toggle('wall-light-bottom', false);
      applyClockColor();
    }
    if (sdlg.open) settingsUI.refresh();
  };

  if (!rise) {
    applyClockTop();
    if (cached?.lightTop !== undefined && cached?.palette) analyzeWall();
    else idleWork(analyzeWall);
    onShow?.();
    showClockFirst(); // first load only: the clock appears now, in its place
  }
  requestAnimationFrame(() => {
    if (turn !== wallTurn) return;
    if (rise) {
      replayClockEntrance();
      save();
      onShow?.();
    }
    if (shownWallKind === 'video') {
      wallVideo.classList.add('ready');
    } else if (shownWallKind === 'html') {
      wallHtml.classList.add('ready');
    } else {
      wallBg.classList.add('ready');
      wallFg.classList.add('ready');
    }
    ghosts.forEach((g) => g.classList.remove('ready'));
  });
  await waitGhostTransition(ghosts);
  if (turn !== wallTurn) return;
  ghosts.forEach((g) => g.remove());
  flushPendingRevokes([wallBg.src, wallFg.src, activeVideoUrl]);
}

/* Photo framing: where the picture sits in the window and how far it's zoomed. Saved with the photo.
   x and y are the focus point (0–100%, 50/50 = centre); zoom is 100–300%. Built-in pictures ignore it. */
const DEFAULT_FRAMING = { x: 50, y: 42, zoom: 100 };
function applyFraming(f) {
  const fr = { ...DEFAULT_FRAMING, ...(f || {}) };
  const root = document.documentElement.style;
  root.setProperty('--wall-pos', `${fr.x}% ${fr.y}%`);
  root.setProperty('--wall-zoom', String(fr.zoom / 100));
}

// Keep the clock you set on this picture. The next picture fades in, and its clock rises
// the way it does when a new tab opens. Nothing else on the page moves.
// When chosen directly by the user (`fromCollection = false`), switches selection to Individual
// wallpaper mode and stops any active collection slideshow.
function useWallpaper(id, { fromCollection = false } = {}) {
  const p = profile();
  const { cfg } = slideshowScope();
  if (!fromCollection) {
    cfg.selectionType = 'wallpaper';
    clearTimeout(slideshowTimer);
    slideshowTimer = null;
  }
  if ((p.wallpaper || FALLBACK_WALL_ID) === id) {
    if (!fromCollection) {
      save();
      if (sdlg.open) { renderWallGrid(); renderCollectionsPanel(); renderSlideshowPanel(); settingsUI.refresh(); }
    }
    return;
  }
  stashClock();
  p.wallpaper = id;
  applyWallpaper(null, { rise: true });
  if (!fromCollection && sdlg.open) { renderWallGrid(); renderCollectionsPanel(); renderSlideshowPanel(); settingsUI.refresh(); }
}

function selectCollection(colId) {
  const scope = slideshowScope();
  const cols = ensureCollections(state.wallCollections, Date.now(), { allowEmpty: true });
  const col = getCollection(cols, colId);
  if (!col) return;
  scope.cfg.selectionType = 'collection';
  scope.cfg.collectionId = col.id;
  clearTimeout(slideshowTimer);
  slideshowTimer = null;
  const availableIds = new Set(Object.keys(BUILTINS));
  listWallpapers().then((mine) => {
    for (const w of mine) if (w?.id) availableIds.add(w.id);
    const resolved = resolveActiveSelection({
      selectionType: 'collection',
      collectionId: col.id,
      wallpaperId: profile().wallpaper || FALLBACK_WALL_ID,
      collections: cols,
      availableIds,
      fallbackId: FALLBACK_WALL_ID,
    });
    if ((resolved.kind === 'collection' || resolved.kind === 'single-collection') && resolved.wallpaperId) {
      useWallpaper(resolved.wallpaperId, { fromCollection: true });
    }
    save();
    scheduleSlideshowTimer({ resetDue: true });
    if (sdlg.open) { renderWallGrid(); renderCollectionsPanel(); renderSlideshowPanel(); settingsUI.refresh(); }
  }).catch(() => {
    save();
    scheduleSlideshowTimer({ resetDue: true });
    if (sdlg.open) { renderWallGrid(); renderCollectionsPanel(); renderSlideshowPanel(); settingsUI.refresh(); }
  });
}

/* wallpaper settings */
let thumbUrls = [];
let wallSearchQuery = '';
async function renderWallGrid() {
  const grid = $('#wallGrid');
  if (!grid) return;
  thumbUrls.forEach(URL.revokeObjectURL); thumbUrls = [];
  let mine = [];
  try { mine = await listWallpapers(); } catch { /* storage unavailable */ }
  const mineItems = mine.map((w) => {
    const u = w.thumb ? URL.createObjectURL(w.thumb) : '';
    if (u) thumbUrls.push(u);
    return {
      id: w.id, name: w.name, thumb: u, mine: true,
      kind: w.kind || 'photo', clockFade: w.clockFade,
    };
  });
  const activeId = profile().wallpaper || FALLBACK_WALL_ID;
  const isIndividual = slideshowCfg().selectionType === 'wallpaper';
  const builtinIds = [...new Set([...REGULAR_WALLPAPER_IDS, ...WORK_WALLPAPER_IDS, ...GAMING_WALLPAPER_IDS, ...Object.keys(LEGACY_BUILTINS)])];
  const allItems = [
    ...builtinIds.map((id) => ({
      id, name: BUILTINS[id].name, description: BUILTINS[id].description || '',
      thumb: BUILTINS[id].thumb, kind: BUILTINS[id].kind || 'photo',
    })),
    ...mineItems,
  ];
  const q = wallSearchQuery.trim().toLowerCase();
  const items = q
    ? allItems.filter((it) => it.name.toLowerCase().includes(q) || (it.description || '').toLowerCase().includes(q) || kindLabel(it.kind).toLowerCase().includes(q))
    : allItems;

  // Ensure compact search filter + always-visible "+ Add" button sit above the scrollable grid.
  let filterWrap = grid.parentElement?.querySelector('.wall-lib-bar');
  if (!filterWrap && grid.parentElement) {
    filterWrap = document.createElement('div');
    filterWrap.className = 'wall-lib-bar';
    const inp = document.createElement('input');
    inp.type = 'search';
    inp.className = 's-input wall-lib-search';
    inp.setAttribute('aria-label', 'Search wallpapers');
    inp.value = wallSearchQuery;
    inp.addEventListener('input', () => { wallSearchQuery = inp.value; renderWallGrid(); });
    const srCount = document.createElement('span');
    srCount.className = 'sr-only wall-lib-sr';
    srCount.setAttribute('role', 'status');
    srCount.setAttribute('aria-live', 'polite');
    const topAdd = document.createElement('button');
    topAdd.type = 'button';
    topAdd.className = 'btn ghost wall-lib-add wall-add';
    topAdd.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg><span>Add</span>';
    topAdd.title = 'Add an image, video, animated image, or HTML wallpaper';
    topAdd.addEventListener('click', () => openWallSource(topAdd));
    filterWrap.append(inp, srCount, topAdd);
    grid.before(filterWrap);
  }
  if (filterWrap) {
    const inp = filterWrap.querySelector('.wall-lib-search');
    if (inp) inp.placeholder = `Search ${allItems.length} wallpapers…`;
    const sr = filterWrap.querySelector('.wall-lib-sr');
    if (sr) sr.textContent = q ? `${items.length} of ${allItems.length} wallpapers match` : '';
  }

  grid.innerHTML = '';

  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wall-item' + (!isIndividual && activeId === it.id ? ' is-in-slideshow' : '');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(activeId === it.id && isIndividual));
    b.title = it.description ? `${it.name} — ${it.description}` : it.name;
    const im = document.createElement('img');
    if (it.thumb) im.src = it.thumb;
    im.loading = 'lazy';
    im.alt = '';
    const nm = document.createElement('span'); nm.className = 'wi-name'; nm.textContent = it.name;
    b.append(im, nm);
    if (isLiveKind(it.kind)) {
      const badge = document.createElement('span');
      badge.className = 'wi-badge';
      badge.textContent = kindLabel(it.kind);
      b.append(badge);
    } else if (getWallpaperMeta(it.id, mine.find((x) => x.id === it.id) || null).capabilities.hasDepth) {
      const badge = document.createElement('span');
      badge.className = 'wi-badge is-depth';
      badge.textContent = 'Depth';
      b.append(badge);
    }
    const editBtn = document.createElement('span');
    editBtn.className = 'wi-edit';
    editBtn.title = `Customize ${it.name}`;
    editBtn.setAttribute('role', 'button');
    editBtn.setAttribute('aria-label', `Customize ${it.name}`);
    editBtn.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 20h4l10.5-10.5a2 2 0 0 0-2.8-2.8L5.2 17.2 4 20z"/></svg>';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openWallpaperEditor(it.id);
    });
    b.append(editBtn);
    if (it.mine) {
      const x = document.createElement('span');
      x.className = 'wi-x'; x.title = 'Delete';
      x.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
      x.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!(await uiConfirm({ title: `Delete “${it.name}”?`, message: 'Modes using it switch back to Alpine Night. It is also removed from collections.', confirmLabel: 'Delete wallpaper', danger: true }))) return;
        await deleteWallpaper(it.id);
        state.wallCollections = removeWallpaperFromAllCollections(state.wallCollections, it.id);
        const oldEntry = wallCache.get(it.id);
        if (oldEntry) {
          wallCache.delete(it.id);
          if (oldEntry.bgUrl) pendingRevoke.add(oldEntry.bgUrl);
          if (oldEntry.fgUrl) pendingRevoke.add(oldEntry.fgUrl);
        }
        for (const p of state.profiles) if (p.wallpaper === it.id) {
          if (p.wallClocks) delete p.wallClocks[it.id];
          p.wallpaper = FALLBACK_WALL_ID;
        }
        loadClock();
        applyTypeStyle();
        save(); applyWallpaper();
        renderWallGrid();
        renderCollectionsPanel();
        renderSlideshowPanel();
      });
      b.append(x);
    }
    b.addEventListener('click', () => {
      useWallpaper(it.id, { fromCollection: false });
    });
    grid.append(b);
  }
}

/* ==================== Wallpaper Collections & Slideshow ==================== */

function slideshowScope() {
  if (state.settings.splitModes) {
    const p = profile();
    p.slideshow = normalizeSlideshow(p.slideshow);
    return { target: p, scopeKey: `mode:${p.id}`, cfg: p.slideshow };
  }
  state.shared.slideshow = normalizeSlideshow(state.shared.slideshow);
  return { target: state.shared, scopeKey: 'shared', cfg: state.shared.slideshow };
}
function slideshowCfg() { return slideshowScope().cfg; }

let selectedCollectionId = DEFAULT_COLLECTION_ID;
let slideshowTimer = null;
let slideshowRuntime = null;
const tabInstanceId = Math.random().toString(36).slice(2, 9);

async function allAvailableWallpaperMap() {
  const map = new Map();
  for (const [id, b] of Object.entries(BUILTINS)) {
    map.set(id, { id, name: b.name, thumb: b.thumb, description: b.description || '', builtin: true, kind: b.kind || 'photo' });
  }
  try {
    const mine = await listWallpapers();
    for (const w of mine) {
      map.set(w.id, {
        id: w.id, name: w.name,
        thumb: w.thumb ? URL.createObjectURL(w.thumb) : '',
        mine: true, kind: w.kind || 'photo',
      });
    }
  } catch { /* ignore */ }
  return map;
}

function revokeMapThumbs(map) {
  for (const v of map.values()) if (v.mine && v.thumb?.startsWith('blob:')) URL.revokeObjectURL(v.thumb);
}

/* ---------- Reusable Lumina-native glass select (replaces native browser <select>) ---------- */
let openGlassMenu = null;
function closeOpenGlassMenu() {
  if (!openGlassMenu) return;
  openGlassMenu.menu.remove();
  openGlassMenu.btn.setAttribute('aria-expanded', 'false');
  openGlassMenu.btn.classList.remove('open');
  openGlassMenu = null;
}
document.addEventListener('pointerdown', (e) => {
  if (openGlassMenu && !openGlassMenu.menu.contains(e.target) && !openGlassMenu.btn.contains(e.target)) {
    closeOpenGlassMenu();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openGlassMenu) {
    e.stopPropagation();
    const b = openGlassMenu.btn;
    closeOpenGlassMenu();
    b.focus();
  }
}, true);

function createGlassSelect({ value, options, ariaLabel = '', disabled = false, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'g-select-wrap';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'g-select-btn';
  btn.disabled = !!disabled;
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);

  const cur = options.find((o) => String(o.value) === String(value)) || options[0] || { value: '', label: '—' };
  const lbl = document.createElement('span');
  lbl.className = 'g-select-label';
  lbl.textContent = cur.label;
  const chev = document.createElement('span');
  chev.className = 'g-select-chev';
  chev.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M7 10l5 5 5-5"/></svg>';
  btn.append(lbl, chev);

  const openMenu = () => {
    if (disabled) return;
    if (openGlassMenu?.btn === btn) { closeOpenGlassMenu(); return; }
    closeOpenGlassMenu();
    const menu = document.createElement('div');
    menu.className = 'g-select-menu';
    menu.setAttribute('role', 'listbox');
    if (ariaLabel) menu.setAttribute('aria-label', ariaLabel);

    options.forEach((opt) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'g-select-opt';
      const selected = String(opt.value) === String(value);
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(selected));
      if (opt.disabled) item.disabled = true;
      item.innerHTML = '<span class="g-opt-text"></span>' + (selected ? '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : '');
      item.querySelector('.g-opt-text').textContent = opt.label;
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        closeOpenGlassMenu();
        if (!opt.disabled && onChange) onChange(opt.value);
      });
      menu.append(item);
    });

    const host = (weDlg?.open && weDlg.contains(btn)) ? weDlg : (sdlg.open && sdlg.contains(btn) ? sdlg : document.body);
    host.append(menu);
    const r = btn.getBoundingClientRect();
    const isModalHost = host === sdlg || host === weDlg;
    const hr = isModalHost ? host.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    menu.style.minWidth = Math.max(r.width, 148) + 'px';
    const mw = menu.offsetWidth;
    const mh = menu.offsetHeight;
    const left = Math.max(8, Math.min(r.left - hr.left, hr.width - mw - 8));
    const spaceBelow = hr.top + hr.height - r.bottom - 10;
    const top = spaceBelow < mh && (r.top - hr.top) > mh + 12
      ? Math.max(8, r.top - hr.top - mh - 6)
      : Math.min(hr.height - mh - 8, r.bottom - hr.top + 6);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('open');
    openGlassMenu = { btn, menu };
    menu.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
    if (sdlg.open) sdlg.scrollLeft = 0;
  };

  btn.addEventListener('click', (e) => { e.stopPropagation(); openMenu(); });
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(); }
  });

  wrap.append(btn);
  return wrap;
}

let expandedCollectionId = null;
let colThumbMap = new Map();
async function renderCollectionsPanel() {
  const el = $('#wallCollectionsPanel');
  if (!el) return;
  closeOpenGlassMenu();
  revokeMapThumbs(colThumbMap);
  colThumbMap = await allAvailableWallpaperMap();
  state.wallCollections = ensureCollections(state.wallCollections, Date.now(), { allowEmpty: true });
  const cols = state.wallCollections;
  const cfg = slideshowCfg();
  const isColMode = cfg.selectionType === 'collection';
  const activeColId = isColMode ? cfg.collectionId : null;
  if (expandedCollectionId && !cols.some((c) => c.id === expandedCollectionId)) expandedCollectionId = null;

  el.innerHTML = '';

  // 1. Current Wallpaper / Selection summary card
  const curId = profile().wallpaper || FALLBACK_WALL_ID;
  const curInfo = colThumbMap.get(curId) || BUILTINS[FALLBACK_WALL_ID];
  const curCard = document.createElement('div');
  curCard.className = 'wc-section wc-current-card';
  const curImg = document.createElement('img');
  if (curInfo?.thumb) curImg.src = curInfo.thumb;
  curImg.alt = '';
  const curMeta = document.createElement('div');
  curMeta.className = 'wc-current-meta';
  const activeCol = activeColId ? getCollection(cols, activeColId) : null;
  const activeColValid = activeCol ? activeCol.items.filter((id) => colThumbMap.has(id)).length : 0;
  const kickerText = activeCol
    ? (activeColValid === 0 ? 'Empty collection' : activeColValid === 1 ? 'Single wallpaper' : 'Active collection')
    : 'Individual wallpaper';
  curMeta.innerHTML = '<div class="wc-kicker"></div><div class="wc-current-name"></div><div class="wc-current-desc"></div>';
  curMeta.querySelector('.wc-kicker').textContent = kickerText;
  curMeta.querySelector('.wc-current-name').textContent = curInfo?.name || 'Alpine Night';
  curMeta.querySelector('.wc-current-desc').textContent = activeCol
    ? activeCol.name
    : (isLiveKind(curInfo?.kind)
        ? `${kindLabel(curInfo.kind)} wallpaper`
        : (getWallpaperMeta(curId, currentWallRec?.id === curId ? currentWallRec : null).capabilities.hasDepth ? 'Depth Clock ready' : (curInfo?.description || 'Static wallpaper')));
  const editCurBtn = document.createElement('button');
  editCurBtn.type = 'button';
  editCurBtn.className = 'btn ghost sm wc-customize-btn';
  editCurBtn.textContent = 'Customize';
  editCurBtn.addEventListener('click', () => openWallpaperEditor(curId));
  curCard.append(curImg, curMeta, editCurBtn);
  el.append(curCard);

  // 2. Your Collections (clean expandable glass cards with preview collages)
  const head = document.createElement('div');
  head.className = 'wc-head';
  head.innerHTML = '<div class="s-label"><div class="s-title">Collections</div><div class="s-hint">Select a collection to control the background, or expand to edit</div></div>';
  const newBtn = document.createElement('button');
  newBtn.type = 'button'; newBtn.className = 'btn ghost wc-new-btn'; newBtn.textContent = '+ New';
  newBtn.addEventListener('click', async () => {
    const name = (await uiPrompt({ title: 'New collection', message: 'Give this wallpaper collection a name.', placeholder: 'e.g. Evening Focus', confirmLabel: 'Create' }))?.trim();
    if (!name) return;
    const { collections, collection } = createCollection(state.wallCollections, { name, items: [curId] });
    state.wallCollections = collections;
    expandedCollectionId = collection.id;
    save();
    renderCollectionsPanel();
    renderSlideshowPanel();
  });
  head.append(newBtn);
  el.append(head);

  const cardsWrap = document.createElement('div');
  cardsWrap.className = 'wc-cards';
  if (!cols.length) {
    const empty = document.createElement('div');
    empty.className = 'wc-empty-state';
    empty.textContent = 'No collections yet. Click “+ New” to create one.';
    cardsWrap.append(empty);
  }
  for (const col of cols) {
    const isActive = isColMode && col.id === activeColId;
    const isExpanded = col.id === expandedCollectionId;
    const validItems = col.items.filter((id) => colThumbMap.has(id));

    const card = document.createElement('div');
    card.className = 'wc-card' + (isActive ? ' is-active' : '') + (isExpanded ? ' is-expanded' : '');

    const rowBtn = document.createElement('button');
    rowBtn.type = 'button';
    rowBtn.className = 'wc-card-head';
    rowBtn.setAttribute('aria-expanded', String(isExpanded));

    // Preview collage (up to 4 thumbnails) or clean empty placeholder
    const preview = document.createElement('div');
    preview.className = 'wc-card-collage' + (validItems.length >= 2 ? ' is-multi' : '') + (validItems.length === 0 ? ' is-empty' : '');
    if (validItems.length === 0) {
      preview.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/><path d="M3 15l5-4 4 3 3-2 6 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" opacity=".6"/></svg>';
    } else {
      const thumbsToShow = validItems.slice(0, 4);
      thumbsToShow.forEach((tid) => {
        const ti = colThumbMap.get(tid);
        const im = document.createElement('img');
        if (ti?.thumb) im.src = ti.thumb;
        im.loading = 'lazy';
        im.alt = '';
        preview.append(im);
      });
    }

    const text = document.createElement('div');
    text.className = 'wc-card-text';
    const title = document.createElement('div');
    title.className = 'wc-card-title';
    title.textContent = col.name;
    const sub = document.createElement('div');
    sub.className = 'wc-card-sub';
    sub.textContent = validItems.length === 0
      ? 'Empty'
      : validItems.length === 1
        ? '1 wallpaper · Static'
        : `${validItems.length} wallpapers`;
    text.append(title, sub);

    const right = document.createElement('div');
    right.className = 'wc-card-right';
    if (isActive) {
      const badge = document.createElement('span');
      badge.className = 'col-active-pill';
      badge.textContent = 'Active';
      right.append(badge);
    }
    const chev = document.createElement('span');
    chev.className = 'wc-chev';
    chev.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M9 6l6 6-6 6"/></svg>';
    right.append(chev);

    rowBtn.append(preview, text, right);
    rowBtn.addEventListener('click', () => {
      expandedCollectionId = isExpanded ? null : col.id;
      renderCollectionsPanel();
    });
    card.append(rowBtn);

    // 3. Collection Management (revealed only when expanded)
    if (isExpanded) {
      const body = document.createElement('div');
      body.className = 'wc-card-body';

      const actRow = document.createElement('div');
      actRow.className = 'wc-actions';
      if (!isActive) {
        const useBtn = document.createElement('button');
        useBtn.type = 'button'; useBtn.className = 'btn ghost'; useBtn.textContent = 'Use collection';
        useBtn.addEventListener('click', () => selectCollection(col.id));
        actRow.append(useBtn);
      }
      const renBtn = document.createElement('button');
      renBtn.type = 'button'; renBtn.className = 'btn ghost'; renBtn.textContent = 'Rename';
      renBtn.addEventListener('click', async () => {
        const name = (await uiPrompt({ title: 'Rename collection', message: 'Choose a new name.', value: col.name, confirmLabel: 'Save' }))?.trim();
        if (!name) return;
        state.wallCollections = renameCollection(state.wallCollections, col.id, name);
        save(); renderCollectionsPanel(); renderSlideshowPanel();
      });
      actRow.append(renBtn);
      const delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'btn ghost danger'; delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        if (!(await uiConfirm({ title: `Delete “${col.name}”?`, message: 'Your wallpapers themselves are kept. If this collection is active, Lumina switches cleanly to another collection or your current wallpaper.', confirmLabel: 'Delete', danger: true }))) return;
        state.wallCollections = deleteCollection(state.wallCollections, col.id);
        const scope = slideshowScope();
        if (scope.cfg.collectionId === col.id) {
          const nextCol = state.wallCollections.find((c) => c.items.length > 0) || state.wallCollections[0] || null;
          if (nextCol) {
            scope.cfg.collectionId = nextCol.id;
            scope.cfg.selectionType = 'collection';
          } else {
            scope.cfg.collectionId = '';
            scope.cfg.selectionType = 'wallpaper';
          }
          clearTimeout(slideshowTimer);
          slideshowTimer = null;
        }
        expandedCollectionId = null;
        save(); scheduleSlideshowTimer(); renderWallGrid(); renderCollectionsPanel(); renderSlideshowPanel(); settingsUI.refresh();
      });
      actRow.append(delBtn);
      body.append(actRow);

      const list = document.createElement('div');
      list.className = 'wc-items';
      if (!validItems.length) {
        const empty = document.createElement('div');
        empty.className = 'wc-empty-state';
        empty.textContent = 'This collection is empty. Add a wallpaper below to use it.';
        list.append(empty);
      } else {
        validItems.forEach((id, idx) => {
          const info = colThumbMap.get(id);
          const itemRow = document.createElement('div');
          itemRow.className = 'wc-item' + (id === curId ? ' is-using' : '');
          const im = document.createElement('img');
          if (info.thumb) im.src = info.thumb;
          im.alt = '';
          const nm = document.createElement('span');
          nm.className = 'wc-item-name';
          nm.textContent = info.name + (isLiveKind(info.kind) ? ` · ${kindLabel(info.kind)}` : '');
          const ctrls = document.createElement('div');
          ctrls.className = 'wc-item-ctrls';

          const prevBtn = document.createElement('button');
          prevBtn.type = 'button'; prevBtn.className = 'wc-icon-btn'; prevBtn.title = 'Use as individual wallpaper'; prevBtn.textContent = id === curId ? 'Using' : 'Use';
          prevBtn.disabled = id === curId && !isColMode;
          prevBtn.addEventListener('click', () => { useWallpaper(id, { fromCollection: false }); });

          const upBtn = document.createElement('button');
          upBtn.type = 'button'; upBtn.className = 'wc-icon-btn'; upBtn.title = 'Move up'; upBtn.textContent = '↑';
          upBtn.disabled = idx === 0;
          upBtn.addEventListener('click', () => {
            state.wallCollections = reorderCollectionItems(state.wallCollections, col.id, idx, idx - 1);
            save(); renderCollectionsPanel();
          });

          const dnBtn = document.createElement('button');
          dnBtn.type = 'button'; dnBtn.className = 'wc-icon-btn'; dnBtn.title = 'Move down'; dnBtn.textContent = '↓';
          dnBtn.disabled = idx === validItems.length - 1;
          dnBtn.addEventListener('click', () => {
            state.wallCollections = reorderCollectionItems(state.wallCollections, col.id, idx, idx + 1);
            save(); renderCollectionsPanel();
          });

          const rmBtn = document.createElement('button');
          rmBtn.type = 'button'; rmBtn.className = 'wc-icon-btn danger'; rmBtn.title = 'Remove from collection'; rmBtn.textContent = '×';
          rmBtn.addEventListener('click', () => {
            state.wallCollections = removeWallpaperFromCollection(state.wallCollections, col.id, id);
            save(); scheduleSlideshowTimer(); renderCollectionsPanel(); renderSlideshowPanel();
          });

          ctrls.append(prevBtn, upBtn, dnBtn, rmBtn);
          itemRow.append(im, nm, ctrls);
          list.append(itemRow);
        });
      }
      body.append(list);

      const addable = [...colThumbMap.values()].filter((w) => !col.items.includes(w.id));
      if (addable.length) {
        const addRow = document.createElement('div');
        addRow.className = 'wc-add-row';
        let pickVal = addable[0].id;
        const gSel = createGlassSelect({
          value: pickVal,
          ariaLabel: 'Add wallpaper to collection',
          options: addable.map((w) => ({
            value: w.id,
            label: isLiveKind(w.kind) ? `${w.name} (${kindLabel(w.kind)})` : w.name,
          })),
          onChange: (v) => {
            pickVal = v;
            const picked = addable.find((x) => x.id === v);
            gSel.querySelector('.g-select-label').textContent = picked
              ? (isLiveKind(picked.kind) ? `${picked.name} (${kindLabel(picked.kind)})` : picked.name)
              : v;
          },
        });
        const addBtn = document.createElement('button');
        addBtn.type = 'button'; addBtn.className = 'btn ghost'; addBtn.textContent = 'Add';
        addBtn.addEventListener('click', () => {
          state.wallCollections = addWallpaperToCollection(state.wallCollections, col.id, pickVal);
          save(); scheduleSlideshowTimer(); renderCollectionsPanel(); renderSlideshowPanel();
        });
        addRow.append(gSel, addBtn);
        body.append(addRow);
      }

      card.append(body);
    }
    cardsWrap.append(card);
  }
  el.append(cardsWrap);
}

function renderSlideshowPanel() {
  const el = $('#wallSlideshowPanel');
  if (!el) return;
  const { cfg } = slideshowScope();
  const cols = ensureCollections(state.wallCollections, Date.now(), { allowEmpty: true });
  el.innerHTML = '';

  if (cfg.selectionType === 'wallpaper') {
    const info = document.createElement('div');
    info.className = 'ss-empty-note';
    info.innerHTML = '<div class="s-title">Slideshow</div><div class="s-hint">An individual wallpaper is active, so slideshow is off. Select a collection with 2 or more wallpapers to rotate automatically.</div>';
    el.append(info);
    return;
  }

  const col = getCollection(cols, cfg.collectionId);
  const itemCount = col ? col.items.length : 0;

  if (!col || itemCount === 0) {
    const info = document.createElement('div');
    info.className = 'ss-empty-note';
    info.innerHTML = `<div class="s-title">Slideshow</div><div class="s-hint">${!col ? 'No active collection selected.' : `<strong>${col.name}</strong> is empty. Add wallpapers to it or select another collection.`}</div>`;
    el.append(info);
    return;
  }

  if (itemCount === 1) {
    const info = document.createElement('div');
    info.className = 'ss-empty-note';
    info.innerHTML = `<div class="s-title">Slideshow</div><div class="s-hint"><strong>${col.name}</strong> has 1 wallpaper, so it displays as a static background. Add another wallpaper to enable slideshow.</div>`;
    el.append(info);
    return;
  }

  const head = document.createElement('div');
  head.className = 'ss-head';
  head.innerHTML = `<div class="s-label"><div class="s-title">Slideshow</div><div class="s-hint">Rotate wallpapers from <strong>${col.name}</strong>${modesOn() && state.settings.splitModes ? ` (${profile().name} mode)` : ''}</div></div>`;
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button'; nextBtn.className = 'btn ghost'; nextBtn.textContent = 'Next wallpaper';
  nextBtn.addEventListener('click', () => advanceSlideshow('manual'));
  head.append(nextBtn);
  el.append(head);

  const row = document.createElement('div');
  row.className = 'ss-controls';

  // Active Collection selector (themed)
  const colWrap = document.createElement('div');
  colWrap.className = 'ss-field';
  colWrap.innerHTML = '<span>Collection</span>';
  colWrap.append(createGlassSelect({
    value: cfg.collectionId,
    ariaLabel: 'Active slideshow collection',
    options: cols.map((c) => ({ value: c.id, label: c.name })),
    onChange: (v) => selectCollection(v),
  }));
  row.append(colWrap);

  // Rotation mode selector (themed)
  const modeWrap = document.createElement('div');
  modeWrap.className = 'ss-field';
  modeWrap.innerHTML = '<span>Rotation</span>';
  modeWrap.append(createGlassSelect({
    value: cfg.mode,
    ariaLabel: 'Slideshow rotation mode',
    options: [
      { value: 'manual', label: 'Manual' },
      { value: 'timed', label: 'Timed slideshow' },
      { value: 'newtab', label: 'On each new tab' },
    ],
    onChange: (v) => {
      slideshowScope().cfg.mode = v;
      slideshowScope().cfg.paused = false;
      save();
      scheduleSlideshowTimer();
      renderSlideshowPanel();
      settingsUI.refresh();
    },
  }));
  row.append(modeWrap);

  // Order selector (themed)
  const ordWrap = document.createElement('div');
  ordWrap.className = 'ss-field';
  ordWrap.innerHTML = '<span>Order</span>';
  ordWrap.append(createGlassSelect({
    value: cfg.order,
    ariaLabel: 'Slideshow order',
    options: [
      { value: 'sequential', label: 'Sequential' },
      { value: 'random', label: 'Random' },
    ],
    onChange: (v) => {
      slideshowScope().cfg.order = v;
      save();
      renderSlideshowPanel();
    },
  }));
  row.append(ordWrap);

  // Interval selector (timed mode, themed)
  if (cfg.mode === 'timed') {
    const intWrap = document.createElement('div');
    intWrap.className = 'ss-field';
    intWrap.innerHTML = '<span>Interval</span>';
    const isCustom = !DEFAULT_SLIDESHOW_INTERVALS.includes(cfg.intervalMinutes);
    const intOpts = [
      ...DEFAULT_SLIDESHOW_INTERVALS.map((m) => ({ value: String(m), label: formatIntervalLabel(m) })),
      ...(isCustom ? [{ value: String(cfg.intervalMinutes), label: `Custom (${formatIntervalLabel(cfg.intervalMinutes)})` }] : []),
      { value: 'custom', label: 'Custom…' },
    ];
    intWrap.append(createGlassSelect({
      value: String(cfg.intervalMinutes),
      ariaLabel: 'Slideshow interval',
      options: intOpts,
      onChange: async (v) => {
        if (v === 'custom') {
          const raw = await uiPrompt({ title: 'Custom interval', message: 'Minutes between wallpaper changes (1–1440).', value: String(cfg.intervalMinutes), confirmLabel: 'Set' });
          const mins = Math.max(1, Math.min(1440, Math.round(Number(raw) || 15)));
          slideshowScope().cfg.intervalMinutes = mins;
        } else {
          slideshowScope().cfg.intervalMinutes = Number(v) || 15;
        }
        save();
        scheduleSlideshowTimer({ resetDue: true });
        renderSlideshowPanel();
        settingsUI.refresh();
      },
    }));
    row.append(intWrap);
  }
  el.append(row);

  if (cfg.mode !== 'manual') {
    const foot = document.createElement('div');
    foot.className = 'ss-foot';
    const noRep = document.createElement('label');
    noRep.className = 'ss-check';
    const cb = Object.assign(document.createElement('input'), { type: 'checkbox', checked: cfg.avoidRepeat !== false });
    cb.addEventListener('change', () => { slideshowScope().cfg.avoidRepeat = cb.checked; save(); });
    noRep.append(cb, document.createTextNode('Avoid repeating last wallpaper'));

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button'; pauseBtn.className = 'btn ghost';
    pauseBtn.textContent = cfg.paused ? 'Resume' : 'Pause';
    pauseBtn.addEventListener('click', () => {
      slideshowScope().cfg.paused = !cfg.paused;
      save();
      scheduleSlideshowTimer();
      renderSlideshowPanel();
      settingsUI.refresh();
    });

    const status = document.createElement('span');
    status.className = 's-hint ss-status';
    if (cfg.paused) status.textContent = 'Paused';
    else if (cfg.mode === 'timed' && slideshowRuntime?.nextChangeAt) {
      const rem = Math.max(1, Math.ceil((slideshowRuntime.nextChangeAt - Date.now()) / 60000));
      status.textContent = `Next change in ~${rem} min`;
    } else if (cfg.mode === 'newtab') {
      status.textContent = 'Changes on next new tab';
    }
    const metaRow = document.createElement('div');
    metaRow.className = 'ss-meta-row';
    metaRow.append(status, pauseBtn);
    foot.append(noRep, metaRow);
    el.append(foot);
  }
}

async function advanceSlideshow(reason = 'manual', { preBoot = false } = {}) {
  const { scopeKey, cfg } = slideshowScope();
  if (cfg.selectionType === 'wallpaper') return false;
  const col = getCollection(state.wallCollections, cfg.collectionId);
  if (!col) return false;
  const avail = await allAvailableWallpaperMap();
  const items = resolveCollectionItems(col, new Set(avail.keys()));
  revokeMapThumbs(avail);
  if (items.length <= 1) return false;
  const curId = profile().wallpaper || FALLBACK_WALL_ID;
  const res = await coordinateSlideshowAdvance({
    scopeKey,
    items,
    slideshow: cfg,
    currentId: curId,
    reason,
    store,
    tabId: tabInstanceId,
  });
  if (res?.state) slideshowRuntime = res.state;
  const changed = !!(res?.changed && res.id && res.id !== curId);
  if (changed) {
    if (preBoot) {
      // Apply directly to state BEFORE the first wallpaper/clock render (zero flash, zero jump).
      profile().wallpaper = res.id;
      loadClock(state);
    } else {
      useWallpaper(res.id, { fromCollection: true });
      if (sdlg.open) { renderWallGrid(); renderCollectionsPanel(); renderSlideshowPanel(); }
    }
  }
  if (!preBoot) scheduleSlideshowTimer();
  return changed;
}

async function scheduleSlideshowTimer({ resetDue = false } = {}) {
  clearTimeout(slideshowTimer);
  slideshowTimer = null;
  if (document.hidden) return;
  const { scopeKey, cfg } = slideshowScope();
  if (cfg.selectionType === 'wallpaper') return;
  if (cfg.mode !== 'timed' || cfg.paused) return;
  const col = getCollection(state.wallCollections, cfg.collectionId);
  if (!col || col.items.length <= 1) return;
  const key = slideshowStateKey(scopeKey);
  const got = await store.get(key).catch(() => ({}));
  let rt = got?.[key] || null;
  const now = Date.now();
  if (resetDue || !rt?.nextChangeAt || rt.collectionId !== col.id) {
    rt = {
      ...(rt || {}),
      activeId: profile().wallpaper || FALLBACK_WALL_ID,
      collectionId: col.id,
      nextChangeAt: now + cfg.intervalMinutes * 60_000,
      revision: (Number(rt?.revision) || 0) + 1,
    };
    await store.set({ [key]: rt }).catch(() => {});
  }
  slideshowRuntime = rt;
  const delay = Math.max(1000, Math.min(24 * 3600_000, rt.nextChangeAt - now));
  slideshowTimer = setTimeout(() => { advanceSlideshow('timed'); }, delay);
}

async function runSlideshowOnOpen({ preBoot = false } = {}) {
  const { scopeKey, cfg } = slideshowScope();
  if (cfg.selectionType === 'wallpaper' || cfg.paused) return false;
  const col = getCollection(state.wallCollections, cfg.collectionId);
  if (!col || col.items.length <= 1) return false;
  if (cfg.mode === 'newtab') {
    return advanceSlideshow('newtab', { preBoot });
  } else if (cfg.mode === 'timed') {
    const key = slideshowStateKey(scopeKey);
    const got = await store.get(key).catch(() => ({}));
    const rt = got?.[key] || null;
    slideshowRuntime = rt;
    if (rt?.nextChangeAt && Date.now() >= rt.nextChangeAt && rt.collectionId === col.id) await advanceSlideshow('timed');
    else scheduleSlideshowTimer();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(slideshowTimer);
    slideshowTimer = null;
    if (wallVideo && shownWallKind === 'video') wallVideo.pause();
  } else {
    verifyActiveWallpaper();
    scheduleSlideshowTimer();
  }
});

/* "Add your own": compact Lumina glass popover for uploading images, live wallpapers, or URLs. */
function openWallSource(anchor) {
  document.querySelector('.wall-src-pop')?.remove();
  const pop = document.createElement('div');
  pop.className = 'mode-icon-pop wall-src-pop';
  pop.setAttribute('role', 'menu');
  pop.setAttribute('aria-label', 'Add wallpaper source');

  const makeOpt = (iconSvg, title, sub, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wall-src-opt';
    btn.setAttribute('role', 'menuitem');
    btn.innerHTML = `<span class="wall-src-ic">${iconSvg}</span><span class="wall-src-txt"><span class="wall-src-title"></span><span class="wall-src-sub"></span></span>`;
    btn.querySelector('.wall-src-title').textContent = title;
    btn.querySelector('.wall-src-sub').textContent = sub;
    btn.addEventListener('click', () => { pop.remove(); onClick(); });
    return btn;
  };

  const dev = makeOpt(
    '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M12 15V4m0 0l-4 4m4-4l4 4M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/></svg>',
    'Upload from device',
    'Image, GIF/WebP, MP4/WebM, or HTML',
    () => wallFile.click(),
  );
  const lnk = makeOpt(
    '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.7M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.6-1.6"/></svg>',
    'Use image URL',
    'Direct link to JPG, PNG, WebP, or GIF',
    () => askWallLink(),
  );
  pop.append(dev, lnk);
  document.body.append(pop);
  const r = anchor.getBoundingClientRect();
  const left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8));
  const top = r.bottom + 6 + pop.offsetHeight > innerHeight ? Math.max(8, r.top - pop.offsetHeight - 6) : r.bottom + 6;
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  const away = (e) => {
    if (!pop.contains(e.target) && e.target !== anchor) {
      pop.remove();
      document.removeEventListener('pointerdown', away, true);
    }
  };
  const onEsc = (e) => {
    if (e.key === 'Escape') { pop.remove(); document.removeEventListener('keydown', onEsc, true); anchor.focus?.(); }
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', onEsc, true);
  }, 0);
  dev.focus({ preventScroll: true });
}

async function askWallLink() {
  const url = (await uiPrompt({ title: 'Wallpaper from a URL', message: 'Paste a direct link to a public image (JPG, PNG, WebP, AVIF, or GIF).', placeholder: 'https://…', confirmLabel: 'Load' }))?.trim();
  if (!url) return;
  const label = $('.wall-add span');
  if (label) label.textContent = 'Loading…';
  try {
    const blob = await imageBlobFromUrl(url);
    const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
    await addWallpaperFile(new File([blob], 'Linked wallpaper.' + ext, { type: blob.type || 'image/jpeg' }));
  } catch (e) {
    uiAlert({ title: 'Can’t load this link', message: e.message || 'Use a direct link to a JPG, PNG, WebP, AVIF, or GIF image.' });
    renderWallGrid();
  }
}

// One file picker for "Add your own" that outlives grid redraws.
const wallFile = Object.assign(document.createElement('input'), { type: 'file', accept: WALLPAPER_FILE_ACCEPT, hidden: true });
document.body.append(wallFile);
wallFile.addEventListener('change', async () => {
  const f = wallFile.files?.[0];
  wallFile.value = '';
  if (f) await addWallpaperFile(f);
});

async function extractVideoThumbnail(file) {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'metadata';
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Video metadata timed out')), 8000);
      v.onloadeddata = () => { clearTimeout(timer); resolve(); };
      v.onerror = () => { clearTimeout(timer); reject(new Error('Unsupported or corrupted video file')); };
      v.src = url;
    });
    const width = v.videoWidth || 0;
    const height = v.videoHeight || 0;
    const duration = Number.isFinite(v.duration) ? v.duration : 0;
    if (!width || !height) throw new Error('Video has no readable frames');
    // Seek slightly into the clip for a representative poster frame.
    if (duration > 0.3) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 1500);
        v.onseeked = () => { clearTimeout(timer); resolve(); };
        v.currentTime = Math.min(0.5, duration * 0.15);
      });
    }
    const max = 360;
    const k = Math.min(1, max / Math.max(width, height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(width * k));
    c.height = Math.max(1, Math.round(height * k));
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const thumb = await new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/jpeg', 0.82));
    return { thumb, width, height, duration };
  } finally {
    v.removeAttribute('src');
    try { v.load(); } catch { /* ignore */ }
    URL.revokeObjectURL(url);
  }
}

async function addWallpaperFile(f) {
  const label = $('.wall-add span');
  if (label) label.textContent = 'Checking…';
  const check = await validateWallpaperFile(f);
  if (!check.ok) {
    uiAlert({ title: 'Unsupported wallpaper file', message: check.error });
    renderWallGrid();
    return;
  }
  if (label) label.textContent = 'Adding…';
  try {
    const cleanName = (f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'My wallpaper').slice(0, 28);
    let rec;
    if (check.kind === 'video') {
      const meta = await extractVideoThumbnail(f);
      rec = {
        id: 'wp_' + Math.random().toString(36).slice(2, 10),
        name: cleanName,
        createdAt: Date.now(),
        kind: 'video',
        mime: check.mime,
        width: meta.width,
        height: meta.height,
        duration: meta.duration,
        bg: new Blob([await f.arrayBuffer()], { type: check.mime }),
        fg: null,
        thumb: meta.thumb || new Blob([], { type: 'image/jpeg' }),
      };
    } else if (check.kind === 'html') {
      const text = await f.text();
      if (hasExternalDependencies(text)) {
        const proceed = await uiConfirm({
          title: 'External links detected',
          message: 'For security, HTML wallpapers run in a strict offline sandbox. External scripts, images, or stylesheets will be blocked. Import anyway?',
          confirmLabel: 'Import anyway',
        });
        if (!proceed) { renderWallGrid(); return; }
      }
      rec = {
        id: 'wp_' + Math.random().toString(36).slice(2, 10),
        name: cleanName,
        createdAt: Date.now(),
        kind: 'html',
        mime: 'text/html',
        bg: new Blob([text], { type: 'text/html' }),
        fg: null,
        thumb: makeHtmlWallpaperThumb(cleanName),
      };
    } else if (check.kind === 'animated') {
      // Preserve original animated bytes intact so animation is never flattened by canvas!
      const bmp = await createImageBitmap(f);
      const k = Math.min(1, 360 / Math.max(bmp.width, bmp.height));
      const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const thumb = await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
      const width = bmp.width, height = bmp.height;
      bmp.close?.();
      rec = {
        id: 'wp_' + Math.random().toString(36).slice(2, 10),
        name: cleanName,
        createdAt: Date.now(),
        kind: 'animated',
        mime: check.mime,
        width,
        height,
        bg: new Blob([await f.arrayBuffer()], { type: check.mime }),
        fg: null,
        thumb,
      };
    } else {
      rec = await photoWallpaper(f);
    }

    await putWallpaper(rec);
    useWallpaper(rec.id, { fromCollection: false });
    renderWallGrid();
    renderCollectionsPanel();
    renderSlideshowPanel();
    if (check.kind === 'photo') openFraming(rec);
  } catch (err) {
    note('Wallpaper import failed', err);
    uiAlert({ title: 'Can’t import this wallpaper', message: err?.message || 'Choose a valid image, video (MP4/WebM), GIF/WebP, or HTML file.' });
    renderWallGrid();
  }
}

/* Framing: drag the picture to choose what shows, and zoom to crop. Saved with the photo. */
function openFraming(rec) {
  const scrim = document.createElement('div');
  scrim.className = 'frame-scrim';
  const box = document.createElement('div');
  box.className = 'frame-box';
  box.innerHTML = `<div class="frame-head"><b>Frame your photo</b><span>Drag to move, zoom to crop</span></div>`;
  const view = document.createElement('div');
  view.className = 'frame-view';
  const img = document.createElement('img');
  img.alt = ''; img.draggable = false;
  img.src = URL.createObjectURL(rec.bg);
  view.append(img);
  const zoom = Object.assign(document.createElement('input'), { type: 'range', min: 100, max: 300, step: 1, value: 100, className: 'frame-zoom' });
  zoom.setAttribute('aria-label', 'Zoom');
  const fr = { x: rec.framing?.x ?? 50, y: rec.framing?.y ?? 50, zoom: rec.framing?.zoom ?? 100 };
  zoom.value = String(fr.zoom);
  let frameRaf = 0;
  const paintNow = () => {
    frameRaf = 0;
    img.style.objectPosition = `${fr.x}% ${fr.y}%`;
    img.style.transform = `scale(${fr.zoom / 100})`;
    img.style.transformOrigin = `${fr.x}% ${fr.y}%`;
  };
  const schedulePaint = () => { if (!frameRaf) frameRaf = requestAnimationFrame(paintNow); };
  let drag = null;
  view.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, fx: fr.x, fy: fr.y, rect: view.getBoundingClientRect() };
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = drag.rect;
    fr.x = Math.max(0, Math.min(100, drag.fx - ((e.clientX - drag.x) / r.width) * 100 / (fr.zoom / 100)));
    fr.y = Math.max(0, Math.min(100, drag.fy - ((e.clientY - drag.y) / r.height) * 100 / (fr.zoom / 100)));
    schedulePaint();
  });
  const end = () => { drag = null; };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  zoom.addEventListener('input', () => { fr.zoom = +zoom.value; schedulePaint(); });
  const actions = document.createElement('div');
  actions.className = 'frame-actions';
  const done = document.createElement('button'); done.type = 'button'; done.className = 'btn primary sm'; done.textContent = 'Save framing';
  const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'btn ghost sm'; skip.textContent = 'Keep as is';
  const close = () => { cancelAnimationFrame(frameRaf); URL.revokeObjectURL(img.src); scrim.remove(); };
  done.addEventListener('click', async () => {
    rec.framing = { ...fr };
    const cached = wallCache.get(rec.id);
    if (cached) cached.rec = rec;
    await putWallpaper(rec);
    applyFraming(rec.framing);
    close();
  });
  skip.addEventListener('click', close);
  actions.append(zoom, skip, done);
  box.append(view, actions);
  scrim.append(box);
  document.body.append(scrim);
  paintNow();
}

// A plain photo wallpaper: no cut-out, so the clock sits in front of it.
async function photoWallpaper(f) {
  const bmp = await createImageBitmap(f);
  const fit = async (max, q) => {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c.convertToBlob({ type: 'image/jpeg', quality: q });
  };
  const [bg, thumb] = [await fit(3840, 0.9), await fit(360, 0.8)];
  bmp.close?.();
  const name = (f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'My photo').slice(0, 24);
  return { id: 'wp_' + Math.random().toString(36).slice(2, 10), name, createdAt: Date.now(), kind: 'photo', bg, fg: null, thumb };
}

let engineBusy = false;
async function renderEngineRow() {
  const box = $('#engineActions'), sub = $('#engineSub');
  if (engineBusy) return;
  const installed = await engineInstalled();
  $('#engineState').textContent = installed ? 'Installed' : 'Not installed';
  box.innerHTML = '';
  const mk = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label; b.addEventListener('click', fn); box.append(b); return b; };
  if (installed) {
    sub.textContent = `Turns your photo into a wallpaper with the clock behind the scene. Uses about ${MODEL_SIZE_MB} MB. Removing it keeps the wallpapers you’ve made.`;
    mk('Open', 'primary sm', openEngine);
    mk('Remove', 'ghost sm engine-remove', async () => {
      if (!(await uiConfirm({ title: 'Remove the 3D Wallpaper Engine?', message: `Frees about ${MODEL_SIZE_MB} MB. Wallpapers you’ve made stay, and you can download it again any time.`, confirmLabel: 'Remove', danger: true }))) return;
      await removeEngine();
      renderEngineRow();
    });
  } else {
    sub.textContent = `Turn your own photos into wallpapers with the clock behind the scene. Optional ${MODEL_SIZE_MB} MB download.`;
    mk('Download', 'primary sm', async (e) => {
      engineBusy = true;
      const btn = e.currentTarget, bar = $('#engineProg');
      btn.disabled = true; bar.hidden = false;
      try {
        await downloadEngine((p) => {
          bar.firstElementChild.style.width = `${(p * 100).toFixed(1)}%`;
          btn.textContent = `${Math.round(p * 100)}%`;
        });
      } catch (err) {
        sub.textContent = `Download failed (${err.message}). Check your connection and try again.`;
        engineBusy = false; bar.hidden = true;
        btn.disabled = false; btn.textContent = 'Retry';
        return;
      }
      engineBusy = false; bar.hidden = true;
      renderEngineRow();
    });
  }
}

/* ============================ unified wallpaper editor ============================ */

const weDlg = $('#wallEditorDialog');
let weState = null; // { wallId, rec, meta, draft, bgUrl, fgUrl, palette, allItems }

function weCleanupUrls() {
  if (!weState) return;
  if (weState.bgUrl?.startsWith('blob:')) URL.revokeObjectURL(weState.bgUrl);
  if (weState.fgUrl?.startsWith('blob:')) URL.revokeObjectURL(weState.fgUrl);
  const vid = $('#weVideo');
  if (vid) {
    vid.pause();
    vid.removeAttribute('src');
    try { vid.load(); } catch { /* ignore */ }
  }
}

function weSyncPreview() {
  if (!weState) return;
  const stage = $('#weStage');
  const bgImg = $('#weBgImg');
  const fgImg = $('#weFgImg');
  const vid = $('#weVideo');
  const d = weState.draft;
  const effStyle = resolveEffectiveClockStyle(d.clockStyle, weState.meta);
  const hasDepth = weState.meta.capabilities.hasDepth;

  stage.classList.toggle('we-clock-normal', effStyle.style === 'normal');
  const weAdaptive = d.clockColor === 'auto' && weState.adaptiveTheme && !weState.adaptiveTheme.monochrome;
  stage.classList.toggle('we-clock-adaptive', !!weAdaptive);
  stage.classList.toggle('we-clock-dark', weEffectiveTone() === 'dark');
  stage.classList.toggle('we-clock-tint', !weAdaptive && !!weFill());
  if (weAdaptive) {
    stage.style.setProperty('--we-ad-top', weState.adaptiveTheme.topColor);
    stage.style.setProperty('--we-ad-mid', weState.adaptiveTheme.midColor);
    stage.style.setProperty('--we-ad-bot', weState.adaptiveTheme.bottomColor);
    stage.style.setProperty('--we-ad-glow', weState.adaptiveTheme.glowColor);
    stage.style.setProperty('--we-ad-date', weState.adaptiveTheme.dateColor);
  }
  stage.dataset.treatment = d.clockTreatment === 'auto'
    ? (weEffectiveTone() === 'dark' ? 'soft' : (weState.meta.preset?.clockTreatment || 'soft'))
    : d.clockTreatment;
  stage.style.setProperty('--we-top', `${d.clockTop}%`);
  stage.style.setProperty('--we-left', `${(d.clockLeft / 2.2).toFixed(1)}%`);
  stage.style.setProperty('--we-scale', String(d.clockScale / 100));
  stage.style.setProperty('--we-weight', String(d.clockWeight));
  stage.style.setProperty('--we-fade', String((d.clockFade || 0) / 100));
  stage.style.setProperty('--we-blur', `${d.wallBlur || 0}px`);
  stage.style.setProperty('--we-depth-strength', String(effStyle.style === 'depth' ? (d.depthStrength ?? 100) / 100 : 0));
  const fill = weFill();
  if (fill) stage.style.setProperty('--we-fill', fill);

  if (weState.meta.kind === 'video') {
    bgImg.hidden = true;
    fgImg.hidden = true;
    vid.hidden = false;
  } else {
    vid.hidden = true;
    bgImg.hidden = false;
    fgImg.hidden = !(hasDepth && effStyle.style === 'depth' && weState.fgUrl);
  }

  const now = new Date();
  let h = now.getHours();
  if (!state.settings.clock24) h = h % 12 || 12;
  $('#weClock').textContent = `${state.settings.clock24 ? String(h).padStart(2, '0') : h}:${String(now.getMinutes()).padStart(2, '0')}`;
  $('#weDate').textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  const pill = $('#weCapPill');
  if (pill) {
    pill.textContent = weState.meta.kind === 'video'
      ? 'Live video · Normal Clock'
      : weState.meta.kind === 'animated'
        ? 'Animated · Normal Clock'
        : weState.meta.kind === 'html'
          ? 'HTML live · Normal Clock'
          : hasDepth
            ? (effStyle.style === 'depth' ? 'Depth Clock active' : 'Depth capable · Normal mode')
            : 'Static photo · Normal Clock';
  }
  const noteEl = $('#weCapsNote');
  if (noteEl) {
    noteEl.textContent = hasDepth
      ? 'This wallpaper includes a foreground cut-out. Switch between Auto, Depth, and Normal or tune Depth strength live.'
      : weState.meta.capabilities.depthReason;
  }
  const frameBtn = $('#weOpenFraming');
  if (frameBtn) frameBtn.hidden = !weState.meta.capabilities.supportsFraming;
}

function weEffectiveTone() {
  const c = weState?.draft?.clockColor || 'auto';
  if (c === 'white' || c === 'dark') return c;
  if (c === 'auto' || c === 'default') return weState?.adaptiveTheme?.polarity || weState?.autoTone || 'white';
  return c;
}
function weFill() {
  const c = weState?.draft?.clockColor || 'auto';
  if (['auto', 'default', 'white', 'dark'].includes(c)) return null;
  return clockFillFor(c, weState?.palette || [], weState?.draft?.clockCustom);
}

function weBuildControls() {
  const box = $('#weControls');
  if (!box || !weState) return;
  box.innerHTML = '';
  const d = weState.draft;
  const caps = weState.meta.capabilities;

  const mkRow = (title, hint = '') => {
    const r = document.createElement('div');
    r.className = 'we-ctl';
    const top = document.createElement('div');
    top.className = 'we-ctl-head';
    const t = document.createElement('span');
    t.textContent = title;
    top.append(t);
    r.append(top);
    if (hint) {
      const h = document.createElement('div');
      h.className = 'we-ctl-hint';
      h.textContent = hint;
      r.append(h);
    }
    box.append(r);
    return { row: r, head: top };
  };

  // Clock style (Auto / Depth / Normal — Depth disabled honestly when unsupported)
  const stRow = mkRow('Clock style', caps.hasDepth ? 'Recommended: ' + (weState.meta.preset.clockStyle === 'depth' ? 'Depth Clock' : 'Normal Clock') : caps.depthReason);
  const seg = document.createElement('div');
  seg.className = 's-seg';
  seg.setAttribute('role', 'radiogroup');
  for (const [val, label, dis] of [['auto', 'Auto', false], ['depth', 'Depth', !caps.hasDepth], ['normal', 'Normal', false]]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.textContent = label;
    b.disabled = dis;
    if (dis) b.title = caps.depthReason;
    b.setAttribute('aria-checked', String(d.clockStyle === val));
    b.addEventListener('click', () => {
      if (dis) return;
      d.clockStyle = val;
      weBuildControls();
      weSyncPreview();
    });
    seg.append(b);
  }
  stRow.row.append(seg);

  // Depth strength (only when depth cutout actually exists)
  const mkSlider = (label, key, min, max, step, fmt, { disabled = false, hint = '' } = {}) => {
    const { row, head } = mkRow(label, hint);
    const out = document.createElement('output');
    out.textContent = fmt(d[key]);
    head.append(out);
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(d[key]);
    inp.disabled = disabled;
    const paint = () => {
      inp.style.setProperty('--fill', ((inp.value - min) / (max - min)) * 100 + '%');
      out.textContent = fmt(+inp.value);
    };
    inp.addEventListener('input', () => {
      d[key] = +inp.value;
      paint();
      weSyncPreview();
    });
    paint();
    row.append(inp);
  };

  if (caps.hasDepth) {
    const eff = resolveEffectiveClockStyle(d.clockStyle, weState.meta);
    mkSlider('Depth strength', 'depthStrength', 0, 100, 1, (v) => `${v}%`, {
      disabled: eff.style !== 'depth',
      hint: eff.style !== 'depth' ? 'Switch Clock style to Depth to adjust foreground overlap.' : 'Adjust foreground layer overlap opacity.',
    });
  }

  // Clock colour (Auto, Light, Dark, 5 wallpaper swatches, Custom)
  const colRow = mkRow('Clock colour', 'Auto adapts clock colour and contrast to the wallpaper.');
  const cc = document.createElement('div');
  cc.className = 'cc-row';
    const bg = weState.adaptiveTheme && !weState.adaptiveTheme.monochrome
      ? `linear-gradient(to bottom, ${weState.adaptiveTheme.topColor}, ${weState.adaptiveTheme.bottomColor})`
      : 'linear-gradient(135deg, #f4f8f9 50%, #181e22 50%)';
  const swatchOpts = [
    { id: 'auto', label: 'Auto (Adaptive)', bg, auto: true },
    ...BASE_SWATCHES.map((o) => ({ ...o, label: o.id === 'white' ? 'Light' : 'Dark' })),
    ...(weState.palette || []).map((c, i) => ({ id: 'w' + i, label: `From wallpaper (${c})`, bg: swatchBg(c) })),
  ];
  const markCc = () => cc.querySelectorAll('.cc-swatch').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === d.clockColor)));
  for (const o of swatchOpts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cc-swatch' + (o.auto ? ' cc-auto' : '');
    b.dataset.id = o.id;
    b.title = o.label;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', o.label);
    b.style.background = o.bg;
    if (o.auto) b.textContent = 'A';
    b.addEventListener('click', () => { d.clockColor = o.id; markCc(); weSyncPreview(); });
    cc.append(b);
  }
  const lab = document.createElement('label');
  lab.className = 'cc-swatch cc-custom';
  lab.dataset.id = 'custom';
  lab.title = 'Custom colour';
  lab.style.setProperty('--cc', d.clockCustom || '#ffb36b');
  const colInp = Object.assign(document.createElement('input'), { type: 'color', value: d.clockCustom || '#ffb36b' });
  colInp.addEventListener('input', () => { d.clockCustom = colInp.value; d.clockColor = 'custom'; lab.style.setProperty('--cc', colInp.value); markCc(); weSyncPreview(); });
  lab.append(colInp);
  cc.append(lab);
  markCc();
  colRow.row.append(cc);

  // Readability treatment
  const trRow = mkRow('Readability treatment');
  const trSeg = document.createElement('div');
  trSeg.className = 's-seg';
  trSeg.setAttribute('role', 'radiogroup');
  for (const [val, label] of [['auto', 'Auto'], ['none', 'Clean'], ['soft', 'Soft'], ['strong', 'Strong']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.textContent = label;
    b.setAttribute('aria-checked', String(d.clockTreatment === val));
    b.addEventListener('click', () => {
      d.clockTreatment = val;
      trSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      weSyncPreview();
    });
    trSeg.append(b);
  }
  trRow.row.append(trSeg);

  mkSlider('Clock position', 'clockTop', 2, 40, 0.5, (v) => `${v}%`);
  mkSlider('Clock size', 'clockScale', 50, 150, 1, (v) => `${v}%`);
  mkSlider('Clock weight', 'clockWeight', 200, 700, 10, (v) => String(v));
  mkSlider('Bottom fade', 'clockFade', 0, 100, 5, (v) => (v ? `${v}%` : 'Off'));
  mkSlider('Wallpaper blur', 'wallBlur', 0, 20, 1, (v) => (v ? `${v}px` : 'Off'));
}

async function loadWallIntoEditor(wallId) {
  weCleanupUrls();
  let rec = null;
  if (!BUILTINS[wallId]) {
    rec = await getWallpaper(wallId).catch(() => null);
  }
  const meta = getWallpaperMeta(wallId, rec);
  const p = profile();
  const saved = p.wallClocks?.[wallId] || {};
  const preset = effectiveWallpaperPreset(meta, null);
  const bgUrl = BUILTINS[wallId]
    ? BUILTINS[wallId].bg
    : (rec?.bg && meta.kind !== 'html' ? URL.createObjectURL(rec.bg) : '');
  const fgUrl = BUILTINS[wallId]
    ? BUILTINS[wallId].fg
    : (rec?.fg ? URL.createObjectURL(rec.fg) : null);

  weState = {
    wallId,
    rec,
    meta,
    bgUrl,
    fgUrl,
    palette: [],
    autoTone: meta.recommendedTextColor === 'dark' ? 'dark' : 'white',
    draft: {
      clockStyle: saved.clockStyle ?? preset.clockStyle ?? 'auto',
      clockColor: (!saved.clockColor || saved.clockColor === 'default') ? (preset.clockColor || 'auto') : saved.clockColor,
      clockCustom: saved.clockCustom ?? preset.clockCustom ?? '#ffb36b',
      clockTop: saved.top ?? preset.clockTop ?? 14,
      clockLeft: saved.left ?? preset.clockLeft ?? 0,
      clockScale: saved.clockScale ?? preset.clockScale ?? 100,
      clockWeight: saved.clockWeight ?? preset.clockWeight ?? 400,
      clockFade: saved.clockFade ?? preset.clockFade ?? 0,
      depthStrength: saved.depthStrength ?? preset.depthStrength ?? 100,
      clockTreatment: saved.clockTreatment ?? preset.clockTreatment ?? 'auto',
      wallBlur: state.settings.wallBlur ?? preset.wallBlur ?? 0,
    },
  };

  $('#weTitle').textContent = `Customize · ${meta.name}`;
  $('#weSub').textContent = meta.builtin
    ? `Personal override for ${modesOn() ? profile().name + ' mode' : 'this wallpaper'}. Built-in defaults stay preserved.`
    : `Custom ${kindLabel(meta.kind).toLowerCase()} wallpaper. Edits save without re-importing.`;

  const bgImg = $('#weBgImg');
  const fgImg = $('#weFgImg');
  const vid = $('#weVideo');
  if (meta.kind === 'video' && bgUrl) {
    vid.src = bgUrl;
    vid.play().catch(() => {});
  } else if (bgUrl) {
    bgImg.src = bgUrl;
    bgImg.onload = () => {
      try {
        weState.palette = pictureColors(bgImg);
        const sampled = sampleMediaContrast(bgImg, { band: estimateClockBand({ topPct: weState.draft.clockTop, leftVw: weState.draft.clockLeft, scalePct: weState.draft.clockScale }), viewW: 640, viewH: 360 });
        if (sampled?.clock?.tone) weState.autoTone = sampled.clock.tone;
        weState.adaptiveTheme = deriveAdaptiveClockColor(weState.palette, sampled?.clock || { tone: weState.autoTone, meanLum: weState.autoTone === 'dark' ? 0.72 : 0.25, stdDev: 0.14 });
        weBuildControls();
        weSyncPreview();
      } catch { /* ignore */ }
    };
  }
  if (fgUrl) fgImg.src = fgUrl;

  const selWrap = $('#weWallSelect');
  if (selWrap) {
    const customList = await listWallpapers().catch(() => []);
    const opts = [
      ...[...REGULAR_WALLPAPER_IDS, ...WORK_WALLPAPER_IDS, ...GAMING_WALLPAPER_IDS, ...Object.keys(LEGACY_BUILTINS)].map((id) => ({
        value: id,
        label: BUILTINS[id].name + (BUILTINS[id].capabilities.hasDepth ? ' (Depth)' : BUILTINS[id].kind === 'video' ? ' (Video)' : ''),
      })),
      ...customList.map((w) => ({ value: w.id, label: `${w.name} (Custom)` })),
    ];
    selWrap.replaceChildren(createGlassSelect({
      value: wallId,
      ariaLabel: 'Choose wallpaper to customize',
      options: opts,
      onChange: (nextId) => loadWallIntoEditor(nextId),
    }));
  }

  weBuildControls();
  weSyncPreview();
}

async function openWallpaperEditor(wallId = profile().wallpaper || FALLBACK_WALL_ID) {
  if (!weDlg) return;
  closeOpenGlassMenu();
  await loadWallIntoEditor(wallId);
  if (!weDlg.open) weDlg.showModal();
}

function closeWallpaperEditor() {
  weCleanupUrls();
  weState = null;
  if (weDlg?.open) weDlg.close();
}

$('#weClose')?.addEventListener('click', closeWallpaperEditor);
$('#weCancel')?.addEventListener('click', closeWallpaperEditor);
weDlg?.addEventListener('click', (e) => { if (e.target === weDlg) closeWallpaperEditor(); });
weDlg?.addEventListener('close', () => { weCleanupUrls(); weState = null; });
$('#weResetDefaults')?.addEventListener('click', () => {
  if (!weState) return;
  const preset = effectiveWallpaperPreset(weState.meta, null);
  weState.draft = {
    clockStyle: preset.clockStyle || 'auto',
    clockColor: preset.clockColor || 'auto',
    clockCustom: preset.clockCustom || '#ffb36b',
    clockTop: preset.clockTop ?? 14,
    clockLeft: preset.clockLeft ?? 0,
    clockScale: preset.clockScale ?? 100,
    clockWeight: preset.clockWeight ?? 400,
    clockFade: preset.clockFade ?? 0,
    depthStrength: preset.depthStrength ?? 100,
    clockTreatment: preset.clockTreatment || 'auto',
    wallBlur: preset.wallBlur ?? 0,
  };
  weBuildControls();
  weSyncPreview();
});
$('#weOpenFraming')?.addEventListener('click', () => {
  if (weState?.rec) openFraming(weState.rec);
});
$('#weSave')?.addEventListener('click', async () => {
  if (!weState) return;
  const { wallId, draft } = weState;
  const p = profile();
  const prev = p.wallClocks?.[wallId] || {};
  p.wallClocks = {
    ...p.wallClocks,
    [wallId]: {
      ...prev,
      clockStyle: draft.clockStyle,
      clockColor: draft.clockColor,
      clockCustom: draft.clockCustom,
      top: draft.clockTop,
      left: draft.clockLeft,
      clockScale: draft.clockScale,
      clockWeight: draft.clockWeight,
      clockFade: draft.clockFade,
      depthStrength: draft.depthStrength,
      clockTreatment: draft.clockTreatment,
    },
  };
  state.settings.wallBlur = draft.wallBlur;
  contrastCache.invalidateWall(wallId);
  if (wallKey(p) === wallId) {
    loadClock(state);
    applyTypeStyle();
    applyClockTop();
    readWallBrightness(wallId, true);
  }
  save();
  closeWallpaperEditor();
  if (sdlg.open) { renderWallGrid(); renderCollectionsPanel(); settingsUI.refresh(); }
});

/* ============================ engine overlay ============================ */

const engineOverlay = $('#engineOverlay');
const engineFrame = $('#engineFrame');
function openEngine() {
  closeSettings();
  setDrawer(false);
  engineFrame.src = 'engine.html?overlay=1';
  engineOverlay.hidden = false;
  engineFrame.addEventListener('load', () => engineFrame.focus(), { once: true });
}
function closeEngine() {
  if (engineOverlay.hidden) return;
  engineOverlay.hidden = true;
  engineFrame.src = 'about:blank'; // frees the model's memory
}
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.source !== engineFrame.contentWindow) return;
  if (e.data?.type === 'bettertab-engine-close') closeEngine();
  if (e.data?.type === 'bettertab-engine-saved') { applyWallpaper(); setTimeout(closeEngine, 700); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !engineOverlay.hidden) closeEngine(); });
engineOverlay.addEventListener('click', (e) => { if (e.target === engineOverlay) closeEngine(); });

/* ============================ weather ============================ */

const WX_KEY = 'wx:cache';
const WX_TTL = 15 * 60 * 1000;
const wxEl = $('#weather');
let wxBusy = false;

async function weatherCoords() {
  const loc = state.settings.weatherLoc;
  if (!loc) return null;                  // no location chosen yet: nothing to show, nothing asked
  if (!loc.auto) return { lat: loc.lat, lon: loc.lon, name: loc.name };
  try {
    const pos = await currentPosition();
    await store.set({ 'wx:coords': pos });
    return { ...pos, name: '' };
  } catch {
    const saved = (await store.get('wx:coords'))['wx:coords'];
    return saved ? { ...saved, name: '' } : null;
  }
}

function paintWeather(w) {
  if (!w || !state.settings.weatherOn) { wxEl.hidden = true; return; }
  $('#wxIcon').innerHTML = iconSvg(w.code, w.isDay);
  $('#wxTemp').textContent = `${Math.round(w.temp)}°${w.unit === 'fahrenheit' ? 'F' : 'C'}`;
  wxEl.title = [describe(w.code), w.name].filter(Boolean).join(' · ');
  wxEl.hidden = false;
  fitTopbar();
}

async function refreshWeather(force = false) {
  if (!state.settings.weatherOn) { wxEl.hidden = true; fitTopbar(); return; }
  const unit = state.settings.weatherUnit;
  const loc = state.settings.weatherLoc;
  const locKey = !loc ? 'none' : loc.auto ? 'auto' : `${loc.lat},${loc.lon}`;
  const cached = (await store.get(WX_KEY))[WX_KEY];
  const fits = cached && cached.unit === unit && cached.locKey === locKey;
  if (fits) paintWeather(cached);          // show the last reading straight away
  if (!force && fits && Date.now() - cached.at < WX_TTL) return;
  if (wxBusy) return;
  wxBusy = true;
  try {
    const c = await weatherCoords();
    if (!c) { if (!fits) wxEl.hidden = true; return; }
    const now = await fetchCurrent(c.lat, c.lon, unit);
    const w = { ...now, unit, locKey, name: c.name, at: Date.now() };
    await store.set({ [WX_KEY]: w });
    paintWeather(w);
  } catch {
    if (!fits) wxEl.hidden = true;        // offline: keep whatever we had
  } finally {
    wxBusy = false;
  }
}
setInterval(() => refreshWeather(), WX_TTL);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshWeather(); });

/* weather location row (rendered inside Settings) */
function renderLocationRow(el) {
  el.innerHTML = `<div class="loc-line">
      <div class="s-label"><div class="s-title">Location</div><div class="s-hint" id="locLabel"></div></div>
      <button type="button" class="btn sm ghost" id="useMyLoc">Use my location</button>
    </div>
    <div class="city-search">
      <input type="text" class="s-input" id="citySearch" placeholder="Search a city" spellcheck="false">
      <button type="button" class="btn sm ghost" id="citySearchBtn">Search</button>
    </div>
    <div class="city-results" id="cityResults"></div>`;
  el.querySelector('#useMyLoc').addEventListener('click', async () => {
    const btn = el.querySelector('#useMyLoc');
    btn.disabled = true; btn.textContent = 'Finding you…';
    try {
      const pos = await currentPosition();   // the browser asks for permission here
      await store.set({ 'wx:coords': pos });
      state.settings.weatherLoc = { auto: true };
      save(); refreshWeather(true);
    } catch {
      $('#locLabel').textContent = 'Couldn’t get your location. Allow it for this page, or search a city.';
      btn.disabled = false; btn.textContent = 'Use my location';
      return;
    }
    settingsUI.refresh();
  });
  el.querySelector('#citySearchBtn').addEventListener('click', runCitySearch);
  el.querySelector('#citySearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runCitySearch(); } });
}
const locName = () => { const l = state.settings.weatherLoc; return !l ? '' : l.auto ? 'My location' : l.name; };
function refreshLocationRow() {
  const loc = state.settings.weatherLoc, btn = $('#useMyLoc');
  $('#locLabel').textContent = !loc ? 'Not set: use your location or search a city'
    : loc.auto ? 'Your current location' : `${loc.name}${loc.detail ? ', ' + loc.detail : ''}`;
  // Always there; shows when it's the one in use.
  const on = !!loc?.auto;
  btn.disabled = on;
  btn.textContent = on ? 'Using my location' : 'Use my location';
  btn.setAttribute('aria-pressed', String(on));
}
async function runCitySearch() {
  const q = $('#citySearch').value.trim();
  const box = $('#cityResults');
  if (q.length < 2) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="msg">Searching…</div>';
  try {
    const list = await searchCities(q);
    box.innerHTML = list.length ? '' : '<div class="msg">No places found</div>';
    for (const c of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.name;
      const d = document.createElement('span');
      d.textContent = c.detail;
      b.append(d);
      b.addEventListener('click', () => {
        state.settings.weatherLoc = { name: c.name, detail: c.detail, lat: c.lat, lon: c.lon };
        box.innerHTML = '';
        $('#citySearch').value = '';
        save(); settingsUI.refresh(); refreshWeather(true);
      });
      box.append(b);
    }
  } catch {
    box.innerHTML = '<div class="msg">Couldn’t search right now. Check your connection.</div>';
  }
}

/* ============================ keep watching ============================ */

const WATCH_MAX_AGE = 1000 * 60 * 60 * 24 * 21; // hide after 3 weeks
const MAX_CARDS = 3;
const continueEl = $('#continue');
const continueRow = $('#continueRow');

// Keep watching scrolls sideways when its cards don't fit the bar's width:
// faded edges and arrows show where more cards are; trackpad swipes (sideways or up/down) scroll it.
function updateContinueEdges() {
  const max = continueRow.scrollWidth - continueRow.clientWidth;
  continueEl.classList.toggle('overflow-l', continueRow.scrollLeft > 4);
  continueEl.classList.toggle('overflow-r', continueRow.scrollLeft < max - 4);
  // Fade the cards that cross a scrollable edge (see .watch-card.at-edge in styles.css).
  const row = continueRow.getBoundingClientRect();
  const fl = continueRow.scrollLeft > 4, fr = continueRow.scrollLeft < max - 4;
  for (const card of continueRow.children) {
    const r = card.getBoundingClientRect();
    const a = fl ? row.left - r.left : -9999, b = fr ? row.right - r.left : 9999;
    const edge = a > -72 || b < r.width + 72;
    card.classList.toggle('at-edge', edge);
    if (edge) { card.style.setProperty('--fa', a + 'px'); card.style.setProperty('--fb', b + 'px'); }
  }
}
continueRow.addEventListener('scroll', updateContinueEdges, { passive: true });
new ResizeObserver(updateContinueEdges).observe(continueRow);
new MutationObserver(() => requestAnimationFrame(updateContinueEdges)).observe(continueRow, { childList: true });
continueRow.addEventListener('wheel', (e) => {
  if (continueRow.scrollWidth <= continueRow.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  e.preventDefault();
  continueRow.scrollBy({ left: e.deltaY, behavior: 'auto' });
}, { passive: false });
continueEl.querySelectorAll('.cw-arrow').forEach((b) => b.addEventListener('click', () => {
  const step = Math.max(continueRow.clientWidth * 0.8, 200);
  continueRow.scrollBy({ left: b.classList.contains('left') ? -step : step });
}));

function timeLeft(sec) {
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 60) return `${m}m left`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}h ${r}m left` : `${h}h left`;
}

function episodeLabel(rec) {
  if (typeof rec.episode === 'string') return rec.episode;          // older saves ("S3 E2")
  if (rec.season && rec.episode) return `S${rec.season} E${rec.episode}`;
  if (rec.episode) return `E${rec.episode}`;
  return '';                                                       // a movie or video
}

function serviceIcon(svc) {
  const scopes = state.settings.splitModes ? state.profiles : [state.shared];
  for (const p of scopes) {
    for (const a of p?.apps || []) {
      if (svc.match.test(a.url)) {
        if (a.icon?.kind === 'remote') return a.icon.url;
        if (iconCache.has(a.id)) return iconCache.get(a.id);
      }
    }
  }
  return null;
}

async function renderContinue() {
  const shown = watchShown(); // per mode
  const on = !shown ? [] : WATCH_SERVICES.filter((svc) => state.settings[svc.setting] !== false);
  const got = on.length ? await store.get(on.map((svc) => watchKey(svc.id))) : {};
  const items = on
    .map((svc) => ({ svc, rec: got[watchKey(svc.id)] }))
    .filter(({ rec }) => {
      if (!rec?.url || !rec.duration) return false;
      const pct = rec.position / rec.duration;
      return pct > 0.01 && pct < 0.95
        && Date.now() - rec.updatedAt < WATCH_MAX_AGE
        && !(rec.dismissedAt && rec.dismissedAt >= rec.updatedAt);
    })
    .sort((a, b) => b.rec.updatedAt - a.rec.updatedAt)
    .slice(0, MAX_CARDS);

  const quiet = dockStack.classList.contains('mode-out');
  await flip(() => [searchEl, continueEl, ...continueRow.children],
    () => {
      continueEl.hidden = !items.length;
      continueRow.replaceChildren(...items.map((it) => watchCard(it.svc, it.rec)));
    },
    { key: (el) => el.dataset.key || el.id || el, enter: !quiet && booted });
  continueRow.scrollLeft = 0;
  requestAnimationFrame(updateContinueEdges);
  setTimeout(updateContinueEdges, 450); // after the cards' entrance animation
}

function dockTopWithoutWatch() {
  if (continueEl.hidden) return dockStack.getBoundingClientRect().top;
  continueEl.hidden = true;
  const top = dockStack.getBoundingClientRect().top;
  continueEl.hidden = false;
  return top;
}

// Would the widgets still fit with Keep watching showing? Measured by showing a stand-in card for
// a moment (and putting things back) in the same frame, so nothing flashes on screen.
function roomForWatch() {
  let top;
  if (!continueEl.hidden) top = dockStack.getBoundingClientRect().top;
  else {
    const kids = [...continueRow.children];
    continueEl.hidden = false;
    continueRow.replaceChildren(watchCard(WATCH_SERVICES[0], { url: '#', title: ' ', position: 1, duration: 2, updatedAt: Date.now() }));
    top = dockStack.getBoundingClientRect().top;
    continueRow.replaceChildren(...kids);
    continueEl.hidden = true;
  }
  return widgets.fitsAbove(top - 14); // same 14px gap as getBounds
}

function watchCard(svc, rec) {
  const pct = rec.position / rec.duration;
  const card = document.createElement('a');
  card.className = 'watch-card';
  card.dataset.key = svc.id;
  card.href = rec.url;
  card.title = `Continue ${rec.title}${episodeLabel(rec) ? ' — ' + episodeLabel(rec) : ''}${rec.episodeTitle ? ': ' + rec.episodeTitle : ''}`;

  const thumb = document.createElement('div');
  thumb.className = 'wc-thumb';
  const play = '<svg class="wc-play" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  if (rec.poster) {
    const img = document.createElement('img');
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.src = rec.poster;
    img.onerror = () => { thumb.innerHTML = play; };
    thumb.append(img);
  } else {
    thumb.innerHTML = play;
  }

  const body = document.createElement('div');
  body.className = 'wc-body';
  const service = document.createElement('div');
  service.className = 'wc-service';
  const badge = document.createElement('span');
  badge.className = 'wc-badge';
  badge.style.background = svc.color;
  const icon = serviceIcon(svc);
  if (icon) { const i = document.createElement('img'); i.alt = ''; i.src = icon; badge.append(i); }
  else badge.innerHTML = '<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true"><path fill="#fff" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  service.append(badge, document.createTextNode(svc.name));

  const title = document.createElement('div');
  title.className = 'wc-title';
  title.textContent = rec.title;
  const ep = document.createElement('div');
  ep.className = 'wc-ep';
  ep.textContent = [episodeLabel(rec) || rec.sub, timeLeft(rec.duration - rec.position)].filter(Boolean).join(' · ');
  const bar = document.createElement('div');
  bar.className = 'wc-bar';
  bar.innerHTML = `<span style="width:${(pct * 100).toFixed(1)}%"></span>`;
  body.append(service, title, ep, bar);

  const x = document.createElement('button');
  x.className = 'wc-x';
  x.type = 'button';
  x.setAttribute('aria-label', 'Dismiss');
  x.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
  x.addEventListener('click', async (e) => {
    e.preventDefault(); e.stopPropagation();
    card.style.pointerEvents = 'none';
    await exit(card);
    await store.set({ [watchKey(svc.id)]: { ...rec, dismissedAt: Date.now() } });
    renderContinue();
  });

  card.append(thumb, body, x);
  return card;
}

/* ============================ search ============================ */

const searchEl = $('#search');
let tabEngine = null;
const searchUI = createSearch({
  root: searchEl,
  // Apps from every mode, the current mode's first, without duplicates.
  getApps: () => {
    if (!state.settings.splitModes) return barApps();
    const seen = new Set();
    const order = [profile(), ...state.profiles.filter((p) => p !== profile())];
    return order.flatMap((p) => p.apps || []).filter((a) => (seen.has(a.url) ? false : seen.add(a.url)));
  },
  iconFor: (a) => iconSrc(a),
  // With "Remember last service" off, a pick in the bar lasts for this tab only.
  getEngine: () => tabEngine || state?.settings?.searchEngine || 'google',
  setEngine: (id) => { if (state.settings.searchRemember === false) tabEngine = id; else { tabEngine = null; state.settings.searchEngine = id; save(); } },
  getOptions: () => ({
    apps: state?.settings?.searchApps !== false,
    newTab: !!state?.settings?.searchNewTab,
    anywhere: state?.settings?.searchAnywhere !== false,
    hints: state?.settings?.searchHints !== false,
  }),
});
function applySearchOn() {
  const hide = !searchShown(); // per mode
  if (searchEl.hidden === hide) return;
  flip(() => [searchEl, continueEl], () => { searchEl.hidden = hide; }, { enter: booted });
}

/* ============================ widgets ============================ */

const widgetLayer = $('#widgetLayer');
// Edge stacks stop just above the bar and the Keep watching cards.
let boundsRaf = 0;
function updateWidgetBounds() {
  if (boundsRaf) return;
  boundsRaf = requestAnimationFrame(() => {
    boundsRaf = 0;
    const top = dockStack.getBoundingClientRect().top;
    widgetLayer.style.setProperty('--w-bottom', Math.max(120, innerHeight - top + 14) + 'px');
    if (state) widgets.render(); // the grid ends just above the bar
  });
}
addEventListener('resize', updateWidgetBounds);
new ResizeObserver(updateWidgetBounds).observe(dockStack);
// Opening a tab: the widgets are placed once, with everything around them ready, then fade in.
let widgetsShown = false;
function showWidgetsFirst() {
  if (widgetsShown) return;
  widgetsShown = true;
  updateWidgetBounds(); // measures the bar and Keep watching, then lays the widgets out
  // Not in requestAnimationFrame: browsers pause rAF in a tab that isn't in front, so the widgets
  // would stay hidden until the tab was switched to and back.
  widgetLayer.classList.add('w-enter');
  widgetLayer.classList.remove('w-hold');
  setTimeout(() => widgetLayer.classList.remove('w-enter'), 600);
}
const widgets = createWidgetLayer({
  layer: widgetLayer,
  getList: () => { const s = setup(); return (s.widgets = s.widgets || []); },
  save,
  getSettings: () => state.settings,
  apps: { all: () => barApps(), onBar: barApps, icon: iconSrc, changed: () => renderDock() },
  // The other modes, for a widget's right-click "Move to …".
  modes: {
    others: otherModes,
    listOf: (id) => {
      if (!state.settings.splitModes) return null;
      const p = state.profiles.find((x) => x.id === id);
      return p ? (p.widgets = p.widgets || []) : null;
    },
  },
  // Imaginary rounded rectangle: under the mode switcher, above the Keep watching cards and bar.
  // Left and right edges line up with the mode switcher and the night button.
  // { noWatch: true } measures as if Keep watching were off (hidden for a moment in the same
  // frame, so nothing flashes): the widget limit never counts its space.
  getBounds: ({ noWatch = false } = {}) => {
    const topEl = $('#profiles').hidden ? $('#nightBtn') : $('#profiles');
    const right = $('#nightBtn').getBoundingClientRect().right || innerWidth - 16;
    const left = $('#profiles').hidden ? innerWidth - right : $('#profiles').getBoundingClientRect().left;
    return {
      left,
      right,
      top: topEl.getBoundingClientRect().bottom + 14,
      bottom: (noWatch ? dockTopWithoutWatch() : dockStack.getBoundingClientRect().top) - 14,
    };
  },
});

/* ============================ boot ============================ */

// Look again when you come back to the tab (e.g. after opening Gmail).
document.addEventListener('visibilitychange', () => { if (!document.hidden && state) addGoogleFolder(); });
// The first time Gmail accounts are found on this browser, a "Gmail accounts" widget is added
// for them (once; remove it and it stays gone, and it's always in + → Widgets).
async function addGoogleFolder() {
  if (state.gaccAdded) return;
  const list = await loadGoogleAccounts().catch(() => []);
  if (!list.length) return; // not signed in to Gmail yet: try again later
  state.gaccAdded = true;
  save();
  const scopes = state.settings.splitModes ? state.profiles : [state.shared];
  if (!scopes.some((p) => (p?.widgets || []).some((w) => w.type === 'gaccounts'))) {
    if (state.settings.widgetsShown === false) { state.settings.widgetsShown = true; applyWidgetsShown(); }
    widgets.add('gaccounts');
  }
}

/* ---------- "A new version is out" + Releases (js/updates.js) ---------- */
let appVersion = '', updateFound = null, updateHint = 'Checks for a new version once a day';
let releasesState = { status: 'idle', releases: [], error: '' };
currentVersion().then((v) => { appVersion = v; if (sdlg.open) settingsUI.refresh(); });

function formatUpdateError(err) {
  if (err?.kind === 'config' || err?.kind === 'rate-limit' || err?.kind === 'http' || err?.kind === 'parse') {
    return err.message;
  }
  return 'Couldn’t reach GitHub. Check your connection and try again.';
}

let lastCheckedAt = 0;
let savedFolderInfo = { hasFolder: false, name: '', permission: 'none' };
let recoveryJournal = null;
let lastInstalledInfo = null;
let updaterState = { stage: 'idle', message: '', progress: null, cancellable: false, error: '', recovered: null, details: '', verificationNote: '', verified: null, version: '' };
let activeUpdateAbort = null;

async function refreshUpdaterMeta({ notifyRecovery = false } = {}) {
  try {
    if (canUseFolderUpdater()) {
      const f = await getSavedFolderState();
      savedFolderInfo = { hasFolder: f.hasFolder, name: f.name, permission: f.permission };
    }
    recoveryJournal = await getRecoveryJournal();
    lastInstalledInfo = await getLastInstalledUpdate();
    if (notifyRecovery && recoveryJournal) showRecoveryNotice(recoveryJournal);
    if (sdlg?.open) settingsUI.refresh();
  } catch (err) {
    note('updater metadata unavailable', err);
  }
}

function showRecoveryNotice(journal) {
  if (!journal) return;
  $('#updNote')?.remove();
  $('#updRecoveryNote')?.remove();
  const el = document.createElement('div');
  el.id = 'updRecoveryNote';
  el.className = 'upd-note upd-recovery-note in';
  el.setAttribute('role', 'alert');
  el.innerHTML = `
    <div class="upd-top">
      <img class="upd-logo" src="assets/icon48.png" alt="">
      <div class="upd-titles"><span class="upd-kicker upd-err-kicker">Update interrupted</span><b class="upd-title">Recovery recommended</b><span class="upd-ver"></span></div>
      <button type="button" class="upd-x" aria-label="Dismiss recovery notice">${X_ICON}</button>
    </div>
    <p class="upd-sub">An update to v${journal.toVersion || '?'} did not finish cleanly. Restore your previous Lumina Tab files before reloading.</p>
    <div class="upd-btns">
      <button type="button" class="upd-btn" data-k="open">Open About</button>
      <button type="button" class="upd-btn primary" data-k="recover">Restore files</button>
    </div>`;
  el.querySelector('.upd-ver').textContent = journal.folderName ? `Folder: ${journal.folderName}` : '';
  el.querySelector('.upd-x').addEventListener('click', () => el.remove());
  el.querySelector('[data-k="open"]').addEventListener('click', () => {
    el.remove();
    if (!sdlg.open) openSettings();
    settingsUI.openSection?.('about');
  });
  el.querySelector('[data-k="recover"]').addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    await runRecoveryFlow();
    if (!recoveryJournal) el.remove();
  });
  document.body.append(el);
}

function openFolderSetupDialog() {
  ensureDialogStyle();
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'ui-pop upd-setup-dlg';
    dlg.setAttribute('aria-labelledby', 'updSetupTitle');
    dlg.innerHTML = `
      <h3 id="updSetupTitle">Choose your Lumina Tab folder</h3>
      <p>To install updates directly, Chrome needs your one-time permission to edit your unpacked Lumina Tab folder. You can change or forget it anytime.</p>
      <div class="upd-setup-steps">
        <div><b>1.</b> Open <code>chrome://extensions</code></div>
        <div><b>2.</b> Find <b>Lumina Tab</b> → click <b>Details</b></div>
        <div><b>3.</b> Note the path under <b>Loaded from</b></div>
        <div><b>4.</b> Pick that exact folder (containing <code>manifest.json</code>)</div>
      </div>
      <div class="upd-setup-err" hidden></div>
      <div class="ui-actions pc-actions">
        <button type="button" class="ui-btn ui-cancel">Cancel</button>
        <button type="button" class="ui-btn primary" data-k="pick">Choose folder</button>
      </div>`;
    const errBox = dlg.querySelector('.upd-setup-err');
    const pickBtn = dlg.querySelector('[data-k="pick"]');
    const done = (val) => {
      dlg.close();
      dlg.remove();
      resolve(val);
    };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(null); });
    dlg.querySelector('.ui-cancel').addEventListener('click', () => done(null));
    pickBtn.addEventListener('click', async () => {
      errBox.hidden = true;
      pickBtn.disabled = true;
      try {
        const res = await chooseInstallFolder({ runningVersion: appVersion || undefined });
        savedFolderInfo = { hasFolder: true, name: res.name, permission: 'granted' };
        settingsUI.refresh();
        done(res.handle);
      } catch (err) {
        if (err?.kind === 'cancelled') {
          pickBtn.disabled = false;
          return;
        }
        errBox.textContent = err?.message || 'Could not select that folder.';
        errBox.hidden = false;
        pickBtn.disabled = false;
      }
    });
    document.body.append(dlg);
    dlg.showModal();
    dlg.querySelector('.ui-cancel').focus();
  });
}

function openHowToFinishDialog(version) {
  ensureDialogStyle();
  const dlg = document.createElement('dialog');
  dlg.className = 'ui-pop upd-setup-dlg';
  dlg.setAttribute('aria-labelledby', 'updFinishTitle');
  dlg.innerHTML = `
    <h3 id="updFinishTitle">Finish updating to v${version || ''}</h3>
    <p>Lumina Tab’s files have been updated. Your settings, modes, widgets, notes, wallpapers, and custom icons stay safely in Chrome storage.</p>
    <div class="upd-setup-steps">
      <div><b>1.</b> Open <code>chrome://extensions</code></div>
      <div><b>2.</b> Find <b>Lumina Tab</b></div>
      <div><b>3.</b> Click the <b>Reload (↻)</b> icon on its card</div>
    </div>
    <p class="upd-setup-note">You can also trigger Chrome’s reload directly below. If it doesn’t reload automatically, use step 3 above.</p>
    <div class="ui-actions pc-actions">
      <button type="button" class="ui-btn ui-cancel">Close</button>
      ${canReloadExtension() ? '<button type="button" class="ui-btn primary" data-k="reload">Reload Lumina now</button>' : ''}
    </div>`;
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.querySelector('.ui-cancel').addEventListener('click', close);
  dlg.querySelector('[data-k="reload"]')?.addEventListener('click', () => {
    try { chrome.runtime.reload(); } catch { close(); }
  });
  document.body.append(dlg);
  dlg.showModal();
  dlg.querySelector('.ui-cancel').focus();
}

async function runRecoveryFlow() {
  let dir = (await getSavedFolderState()).handle;
  if (!dir) {
    dir = await openFolderSetupDialog();
    if (!dir) return;
  }
  updaterState = { stage: 'rolling-back', message: 'Restoring previous files…', progress: null, cancellable: false, error: '', recovered: null, details: '', verificationNote: '', verified: null, version: recoveryJournal?.toVersion || '' };
  settingsUI.refresh();
  try {
    const rb = await recoverInterruptedUpdate(dir, {
      onProgress: (done, total) => {
        updaterState = { ...updaterState, progress: total > 0 ? done / total : null, message: `Restoring previous files (${done}/${total})…` };
        settingsUI.refresh();
      },
    });
    if (rb.recovered) {
      recoveryJournal = null;
      updaterState = { stage: 'idle', message: '', progress: null, cancellable: false, error: '', recovered: null, details: '', verificationNote: '', verified: null, version: '' };
      showToast('Previous Lumina Tab files restored.');
    } else {
      recoveryJournal = await getRecoveryJournal();
      updaterState = {
        stage: 'error',
        message: 'Recovery could not restore every file.',
        progress: null,
        cancellable: false,
        error: rb.errors[0] || 'Download the ZIP from GitHub Releases and extract it over your folder.',
        recovered: false,
        details: rb.errors.join('; '),
        verificationNote: '',
        verified: null,
        version: recoveryJournal?.toVersion || '',
      };
    }
  } catch (err) {
    updaterState = {
      stage: 'error',
      message: 'Recovery could not run.',
      progress: null,
      cancellable: false,
      error: err?.message || 'Grant folder permission to restore previous files.',
      recovered: false,
      details: '',
      verificationNote: '',
      verified: null,
      version: recoveryJournal?.toVersion || '',
    };
  }
  settingsUI.refresh();
}

async function startFolderUpdate(rel) {
  if (!rel || activeUpdateAbort) return;
  if (!canUseFolderUpdater()) {
    updaterState = { stage: 'error', message: 'Folder updates unavailable', progress: null, cancellable: false, error: 'This browser does not support folder-based updates. Use Download ZIP instead.', recovered: null, details: '', verificationNote: '', verified: null, version: rel.version || '' };
    settingsUI.refresh();
    return;
  }

  let dir = (await getSavedFolderState()).handle;
  if (!dir) {
    dir = await openFolderSetupDialog();
    if (!dir) return;
  }

  // Open About in Settings so progress, verification, success, or errors are unmistakable
  if (!sdlg.open) openSettings();
  settingsUI.openSection?.('about');
  hideUpdate();

  const ctrl = new AbortController();
  activeUpdateAbort = ctrl;
  updaterState = { stage: 'checking-folder', message: 'Checking folder permission…', progress: null, cancellable: true, error: '', recovered: null, details: '', verificationNote: '', verified: null, version: rel.version };
  settingsUI.refresh();

  try {
    const res = await installRelease(rel, {
      dirHandle: dir,
      runningVersion: appVersion || undefined,
      signal: ctrl.signal,
      onState: (st) => {
        updaterState = {
          ...updaterState,
          ...st,
          error: '',
        };
        settingsUI.refresh();
      },
    });
    lastInstalledInfo = res;
    savedFolderInfo = { ...savedFolderInfo, hasFolder: true, permission: 'granted' };
    recoveryJournal = null;
  } catch (err) {
    if (err?.kind === 'cancelled') {
      updaterState = { stage: 'idle', message: 'Update cancelled. Nothing was changed.', progress: null, cancellable: false, error: '', recovered: null, details: '', verificationNote: '', verified: null, version: rel.version };
    } else if (err?.kind === 'wrong-folder' || err?.kind === 'wrong-extension' || err?.kind === 'version-mismatch' || err?.kind === 'git-repo') {
      recoveryJournal = await getRecoveryJournal();
      updaterState = {
        stage: 'error',
        message: 'Folder validation failed',
        progress: null,
        cancellable: false,
        error: err.message,
        recovered: null,
        details: err.details || '',
        verificationNote: '',
        verified: null,
        version: rel.version,
      };
    } else {
      recoveryJournal = await getRecoveryJournal();
      updaterState = {
        stage: 'error',
        message: err?.kind === 'rollback-failed' ? 'Update failed — recovery needed' : 'Update failed',
        progress: null,
        cancellable: false,
        error: err?.message || 'The update could not be completed. Nothing was corrupted.',
        recovered: err?.recovered ?? null,
        details: err?.details || '',
        verificationNote: '',
        verified: null,
        version: rel.version,
      };
    }
  } finally {
    activeUpdateAbort = null;
    settingsUI.refresh();
  }
}

async function runUpdateCheck(btn) {
  if (btn) btn.disabled = true;
  updateHint = 'Checking GitHub…';
  settingsUI.refresh();
  try {
    const res = await checkUpdateStatus({ force: true, ignoreDismissed: true });
    lastCheckedAt = Date.now();
    releasesState = res.status === 'empty'
      ? { status: 'empty', releases: [], error: '' }
      : { status: 'ready', releases: res.releases, error: '' };
    if (res.status === 'update') {
      updateFound = res.latest;
      updateHint = `${PRODUCT_NAME} ${res.latest.version} is available`;
      showUpdate({ again: true });
    } else if (res.status === 'empty') {
      updateFound = null;
      updateHint = 'No published releases yet on GitHub';
    } else {
      updateFound = null;
      updateHint = 'You’re up to date';
    }
  } catch (err) {
    updateHint = formatUpdateError(err);
    if (releasesState.status === 'idle' || releasesState.status === 'loading') {
      releasesState = { status: 'error', releases: [], error: updateHint };
    }
  } finally {
    if (btn) btn.disabled = false;
    settingsUI.refresh();
  }
}

async function loadReleases({ force = false } = {}) {
  if (releasesState.status === 'loading') return;
  if (!force && releasesState.status === 'ready') return;
  if (!force) {
    const cached = (await store.get('upd:last').catch(() => ({})))['upd:last'];
    if (cached && Array.isArray(cached.releases) && Date.now() - (cached.at || 0) <= 86400000) {
      lastCheckedAt = Number(cached.at) || 0;
      releasesState = cached.empty
        ? { status: 'empty', releases: [], error: '' }
        : { status: 'ready', releases: cached.releases, error: '' };
      settingsUI.refresh();
      return;
    }
  }
  releasesState = { status: 'loading', releases: [], error: '' };
  settingsUI.refresh();
  try {
    const res = await checkUpdateStatus({ force: true, ignoreDismissed: true });
    lastCheckedAt = Date.now();
    releasesState = res.status === 'empty'
      ? { status: 'empty', releases: [], error: '' }
      : { status: 'ready', releases: res.releases, error: '' };
  } catch (err) {
    releasesState = { status: 'error', releases: [], error: formatUpdateError(err) };
  }
  settingsUI.refresh();
}

function renderReleasesBox(box) {
  if (!box) return;
  box.innerHTML = '';

  const channel = getInstallChannelInfo();
  const latest = releasesState.status === 'ready' && releasesState.releases.length ? releasesState.releases[0] : null;
  const hasUpdate = !!updateFound;
  const activeRel = updateFound || latest;
  const busy = ['checking-folder', 'downloading', 'verifying', 'preparing', 'installing', 'rolling-back'].includes(updaterState.stage);
  const isSuccess = updaterState.stage === 'success';
  const isError = updaterState.stage === 'error';

  const card = document.createElement('div');
  card.className = 'upd-card' + (busy ? ' is-busy' : '') + (isSuccess ? ' is-success' : '') + (isError ? ' is-error' : '');

  // Header + status badge
  const head = document.createElement('div');
  head.className = 'upd-card-head';
  const titleWrap = document.createElement('div');
  const title = document.createElement('span');
  title.className = 's-title';
  title.textContent = 'Update status';
  titleWrap.append(title);
  const badge = document.createElement('span');
  if (recoveryJournal) {
    badge.className = 'upd-badge is-err';
    badge.textContent = 'Recovery needed';
  } else if (busy) {
    badge.className = 'upd-badge is-busy';
    badge.textContent = updaterState.stage === 'rolling-back' ? 'Rolling back' : 'Updating…';
  } else if (isSuccess) {
    badge.className = 'upd-badge is-ok';
    badge.textContent = 'Installed';
  } else if (isError) {
    badge.className = 'upd-badge is-err';
    badge.textContent = 'Update failed';
  } else {
    badge.className = 'upd-badge ' + (hasUpdate ? 'is-new' : releasesState.status === 'error' ? 'is-err' : 'is-ok');
    badge.textContent = hasUpdate
      ? 'Update available'
      : releasesState.status === 'loading'
        ? 'Checking…'
        : releasesState.status === 'error'
          ? 'Check failed'
          : releasesState.status === 'ready'
            ? 'Up to date'
            : 'Not checked';
  }
  head.append(titleWrap, badge);
  card.append(head);

  // Version & channel metadata grid
  const grid = document.createElement('dl');
  grid.className = 'upd-grid';
  const addRow = (k, v) => {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    grid.append(dt, dd);
  };
  addRow('Installed', appVersion ? `v${appVersion}` : '—');
  addRow('Latest stable', latest ? `v${latest.version}` : (releasesState.status === 'empty' ? 'None published' : '—'));
  if (latest?.publishedAt) addRow('Released', new Date(latest.publishedAt).toLocaleDateString());
  addRow('Last checked', formatLastChecked(lastCheckedAt));
  addRow('Channel', channel.label);
  card.append(grid);

  // State F (Recovery): incomplete update journal detected
  if (recoveryJournal && !busy) {
    const rec = document.createElement('div');
    rec.className = 'upd-state-box is-err';
    rec.innerHTML = '<b>Interrupted update detected</b><p></p><div class="upd-state-actions"></div>';
    const errDetail = recoveryJournal.error
      ? `: ${String(recoveryJournal.error).trim().replace(/[.!?]+$/, '')}.`
      : '.';
    rec.querySelector('p').textContent = `An earlier update to v${recoveryJournal.toVersion || '?'} did not finish${errDetail} Restore your backed-up files before reloading Chrome.`;
    const ra = rec.querySelector('.upd-state-actions');
    const rb = document.createElement('button');
    rb.type = 'button'; rb.className = 'btn sm primary'; rb.textContent = 'Restore previous files';
    rb.addEventListener('click', () => runRecoveryFlow());
    const db = document.createElement('button');
    db.type = 'button'; db.className = 'btn sm ghost'; db.textContent = 'Dismiss';
    db.addEventListener('click', async () => { await clearRecoveryJournal(); recoveryJournal = null; settingsUI.refresh(); });
    ra.append(rb, db);
    card.append(rec);
  }

  // State D: Installing (real measurable progress only)
  if (busy) {
    const progBox = document.createElement('div');
    progBox.className = 'upd-state-box is-busy';
    const stageLbl = document.createElement('div');
    stageLbl.className = 'upd-prog-label';
    stageLbl.textContent = updaterState.message || 'Preparing update…';
    const pctSpan = document.createElement('span');
    pctSpan.textContent = typeof updaterState.progress === 'number' ? `${Math.round(updaterState.progress * 100)}%` : '';
    const topRow = document.createElement('div');
    topRow.className = 'upd-prog-top';
    topRow.append(stageLbl, pctSpan);
    const bar = document.createElement('div');
    bar.className = 'upd-prog-bar' + (typeof updaterState.progress === 'number' ? '' : ' is-indeterminate');
    bar.setAttribute('role', 'progressbar');
    if (typeof updaterState.progress === 'number') {
      bar.setAttribute('aria-valuenow', String(Math.round(updaterState.progress * 100)));
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', '100');
    }
    const fill = document.createElement('span');
    if (typeof updaterState.progress === 'number') fill.style.width = `${Math.round(updaterState.progress * 100)}%`;
    bar.append(fill);
    progBox.append(topRow, bar);
    if (updaterState.verificationNote) {
      const vn = document.createElement('p');
      vn.className = 'upd-verify-note';
      vn.textContent = updaterState.verificationNote;
      progBox.append(vn);
    }
    const footRow = document.createElement('div');
    footRow.className = 'upd-prog-foot';
    const noteTxt = document.createElement('span');
    noteTxt.textContent = updaterState.cancellable ? 'Safe to cancel before installation begins.' : 'Installing files — please keep this tab open.';
    footRow.append(noteTxt);
    if (updaterState.cancellable && activeUpdateAbort) {
      const cb = document.createElement('button');
      cb.type = 'button'; cb.className = 'btn sm ghost'; cb.textContent = 'Cancel';
      cb.addEventListener('click', () => activeUpdateAbort?.abort());
      footRow.append(cb);
    }
    progBox.append(footRow);
    card.append(progBox);
  } else if (isSuccess) {
    // State E: Successful installation — honest reload required!
    const okBox = document.createElement('div');
    okBox.className = 'upd-state-box is-ok';
    const h = document.createElement('b');
    h.textContent = `Lumina Tab v${updaterState.version || activeRel?.version || ''} files installed`;
    const p = document.createElement('p');
    p.textContent = 'All settings, modes, widgets, notes, wallpapers, and custom icons stay intact in Chrome storage. Reload Lumina Tab from chrome://extensions to activate the new version.';
    const vBadge = document.createElement('span');
    vBadge.className = 'upd-verify-pill ' + (updaterState.verified ? 'is-verified' : 'is-warn');
    vBadge.textContent = updaterState.verified
      ? 'SHA-256 verified'
      : 'Archive validated (no digest published)';
    const sa = document.createElement('div');
    sa.className = 'upd-state-actions';
    const how = document.createElement('button');
    how.type = 'button'; how.className = 'btn sm primary'; how.textContent = 'How to finish';
    how.addEventListener('click', () => openHowToFinishDialog(updaterState.version || activeRel?.version || ''));
    sa.append(how);
    if (canReloadExtension()) {
      const relBtn = document.createElement('button');
      relBtn.type = 'button'; relBtn.className = 'btn sm ghost'; relBtn.textContent = 'Reload now';
      relBtn.addEventListener('click', () => { try { chrome.runtime.reload(); } catch { openHowToFinishDialog(updaterState.version || ''); } });
      sa.append(relBtn);
    }
    okBox.append(h, vBadge, p, sa);
    card.append(okBox);
  } else if (isError) {
    // State F: Failure with honest recovery details + Retry + Download ZIP
    const errBox = document.createElement('div');
    errBox.className = 'upd-state-box is-err';
    const h = document.createElement('b');
    h.textContent = updaterState.message || 'Update failed';
    const p = document.createElement('p');
    p.textContent = updaterState.error || 'Could not install this update.';
    errBox.append(h, p);
    if (updaterState.recovered === true) {
      const rNote = document.createElement('span');
      rNote.className = 'upd-verify-pill is-verified';
      rNote.textContent = 'Previous files restored';
      errBox.append(rNote);
    } else if (updaterState.recovered === false) {
      const rNote = document.createElement('span');
      rNote.className = 'upd-verify-pill is-err';
      rNote.textContent = 'Rollback incomplete — reinstall recommended';
      errBox.append(rNote);
    }
    if (updaterState.details) {
      const det = document.createElement('small');
      det.className = 'upd-err-det';
      det.textContent = updaterState.details;
      errBox.append(det);
    }
    const ea = document.createElement('div');
    ea.className = 'upd-state-actions';
    if (hasUpdate && activeRel) {
      const retry = document.createElement('button');
      retry.type = 'button'; retry.className = 'btn sm primary'; retry.textContent = 'Retry update';
      retry.addEventListener('click', () => startFolderUpdate(activeRel));
      ea.append(retry);
    }
    if (activeRel?.download && activeRel.download !== activeRel.notes) {
      const dl = document.createElement('a');
      dl.className = 'btn sm ghost'; dl.href = activeRel.download; dl.target = '_blank'; dl.rel = 'noopener noreferrer';
      dl.textContent = 'Download ZIP';
      ea.append(dl);
    }
    errBox.append(ea);
    card.append(errBox);
  } else if (latest?.summary) {
    const notes = document.createElement('p');
    notes.className = 'upd-notes';
    notes.textContent = latest.summary;
    card.append(notes);
  } else if (releasesState.status === 'error') {
    const errP = document.createElement('p');
    errP.className = 'upd-notes is-err';
    errP.textContent = releasesState.error || 'Couldn’t reach GitHub.';
    card.append(errP);
  }

  // Primary & secondary actions (State A / idle)
  if (!busy && !isSuccess && !isError) {
    const actions = document.createElement('div');
    actions.className = 'upd-card-actions';
    if (hasUpdate && activeRel && channel.channel === 'unpacked' && canUseFolderUpdater()) {
      const updBtn = document.createElement('button');
      updBtn.type = 'button';
      updBtn.className = 'btn sm primary';
      updBtn.textContent = 'Update now';
      updBtn.addEventListener('click', () => startFolderUpdate(activeRel));
      actions.append(updBtn);
    }
    if (activeRel?.download && activeRel.download !== activeRel.notes) {
      const dl = document.createElement('a');
      dl.className = `btn sm ${hasUpdate && !canUseFolderUpdater() ? 'primary' : 'ghost'}`;
      dl.href = activeRel.download;
      dl.target = '_blank';
      dl.rel = 'noopener noreferrer';
      dl.textContent = hasUpdate ? 'Download ZIP' : 'Download latest ZIP';
      actions.append(dl);
    }
    if (activeRel?.notes) {
      const wn = document.createElement('a');
      wn.className = 'btn sm ghost';
      wn.href = activeRel.notes;
      wn.target = '_blank';
      wn.rel = 'noopener noreferrer';
      wn.textContent = 'What’s new';
      actions.append(wn);
    }
    const repoLink = document.createElement('a');
    repoLink.className = 'rel-link';
    repoLink.href = REPO_URL;
    repoLink.target = '_blank';
    repoLink.rel = 'noopener noreferrer';
    repoLink.textContent = 'GitHub';
    actions.append(repoLink);
    card.append(actions);
  }

  // State B / C: Saved installation folder controls for unpacked Chrome installs
  if (channel.channel === 'unpacked' && canUseFolderUpdater()) {
    const fBox = document.createElement('div');
    fBox.className = 'upd-folder-box';
    const fTop = document.createElement('div');
    fTop.className = 'upd-folder-top';
    const fInfo = document.createElement('div');
    const fLbl = document.createElement('span');
    fLbl.className = 'upd-folder-lbl';
    fLbl.textContent = savedFolderInfo.hasFolder
      ? `Folder: ${savedFolderInfo.name}`
      : 'One-click updates not set up';
    const fSub = document.createElement('span');
    fSub.className = 'upd-folder-sub';
    fSub.textContent = savedFolderInfo.hasFolder
      ? (savedFolderInfo.permission === 'granted' ? 'Ready to update' : 'Permission will be requested on update')
      : 'Optional — choose your unpacked Lumina Tab folder once.';
    fInfo.append(fLbl, fSub);
    fTop.append(fInfo);
    const fBtns = document.createElement('div');
    fBtns.className = 'upd-folder-btns';
    const chBtn = document.createElement('button');
    chBtn.type = 'button'; chBtn.className = 'btn sm ghost'; chBtn.disabled = busy;
    chBtn.textContent = savedFolderInfo.hasFolder ? 'Change folder' : 'Choose folder';
    chBtn.addEventListener('click', async () => {
      const picked = await openFolderSetupDialog();
      if (picked) showToast(`Saved update folder: ${savedFolderInfo.name}`);
    });
    fBtns.append(chBtn);
    if (savedFolderInfo.hasFolder) {
      const fgBtn = document.createElement('button');
      fgBtn.type = 'button'; fgBtn.className = 'btn sm ghost'; fgBtn.disabled = busy;
      fgBtn.textContent = 'Forget';
      fgBtn.addEventListener('click', async () => {
        await forgetFolder();
        savedFolderInfo = { hasFolder: false, name: '', permission: 'none' };
        settingsUI.refresh();
      });
      fBtns.append(fgBtn);
    }
    fBox.append(fTop, fBtns);
    card.append(fBox);
  }

  const foot = document.createElement('p');
  foot.className = 'upd-channel-note';
  foot.textContent = channel.channel === 'unpacked'
    ? (canUseFolderUpdater()
      ? (hasUpdate && !savedFolderInfo.hasFolder
        ? 'Initial folder setup required for Update now — or download the ZIP and reload in chrome://extensions.'
        : 'Updates write verified release files to your chosen folder. Chrome storage data stays untouched.')
      : 'Your browser cannot edit unpacked folders directly. Extract the ZIP over your folder and reload in chrome://extensions.')
    : channel.explanation;
  card.append(foot);

  box.append(card);
}
function hideUpdate() {
  const el = $('#updNote');
  if (!el) return;
  el.classList.remove('in');
  setTimeout(() => el.remove(), 300);
}
const X_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
const NOTE_SUB = `Download it, unzip it over your ${PRODUCT_NAME} folder, then press ↻ on the extensions page. Your settings, notes and wallpapers stay.`;

/** The update card: Lumina Tab's icon, new version, Update now (opt-in folder updater), What's new, and Download ZIP. */
async function showUpdate({ again = false } = {}) {
  if (state.settings.updateCheck === false) return;
  if (recoveryJournal || $('#updRecoveryNote')) return; // recovery notice always takes priority
  const rel = again ? updateFound : await checkForUpdate().catch(() => null);
  if (!rel) return;
  updateFound = rel;
  $('#updNote')?.remove();
  const folderMode = canUseFolderUpdater();
  const needsSetup = folderMode && !savedFolderInfo.hasFolder;
  const el = document.createElement('div');
  el.id = 'updNote';
  el.className = 'upd-note';
  el.setAttribute('role', 'status');
  el.innerHTML = `
    <div class="upd-top">
      <img class="upd-logo" src="assets/icon48.png" alt="">
      <div class="upd-titles"><span class="upd-kicker">Update available</span><b class="upd-title"></b><span class="upd-ver"></span></div>
      <button type="button" class="upd-x" aria-label="Dismiss until the next version" title="Dismiss until the next version">${X_ICON}</button>
    </div>
    <p class="upd-sub"></p>
    <div class="upd-btns">
      ${folderMode ? '<button type="button" class="upd-btn primary wide" data-k="upd">Update now</button>' : ''}
      <a class="upd-btn" target="_blank" rel="noopener noreferrer" data-k="notes">What’s new</a>
      <a class="upd-btn${folderMode ? '' : ' primary'}" target="_blank" rel="noopener noreferrer" data-k="dl">Download ZIP</a>
    </div>`;
  el.querySelector('.upd-title').textContent = `${PRODUCT_NAME} ${rel.version}`;
  el.querySelector('.upd-ver').textContent = appVersion ? `You have v${appVersion}` : '';
  el.querySelector('.upd-sub').textContent = rel.summary
    || (needsSetup ? 'One-time folder setup enables one-click updates. Your settings and data stay intact.' : NOTE_SUB);
  el.querySelector('[data-k="notes"]').href = rel.notes;
  el.querySelector('[data-k="dl"]').href = rel.download;
  el.querySelector('[data-k="upd"]')?.addEventListener('click', () => startFolderUpdate(rel));
  el.querySelector('.upd-x').addEventListener('click', () => { dismissUpdate(rel.version); hideUpdate(); });
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
}

/* One-time cleanup for the removed Tab groups widget. Its saved copies are deleted only when every entry has
   exactly the shape that widget wrote; anything else stored under that key is left alone. Chrome's own tab
   groups and bookmarks are never touched. */
async function retireTabGroupsData() {
  try {
    const got = (await store.get('tg:saved'))['tg:saved'];
    if (got !== undefined) {
      const ours = Array.isArray(got) && got.every((e) => e && typeof e.id === 'string' && e.id.startsWith('sv_')
        && typeof e.title === 'string' && Array.isArray(e.urls) && e.urls.every((u) => typeof u === 'string'));
      if (ours) await store.remove('tg:saved');
    }
  } catch { /* storage unavailable: nothing is deleted */ }
  // The removed self-updater kept a folder handle in its own IndexedDB database. Nothing else uses it.
  try { indexedDB.deleteDatabase('bettertab-updater'); } catch { /* not available: harmless to skip */ }
}

async function boot() {
  // Fallbacks first: if anything below is slow (icons, dock, Keep watching), the page still shows.
  setTimeout(showClockFirst, 1500); // a wallpaper that never loads still gets its clock
  setTimeout(showWidgetsFirst, 1500); // and widgets show even if something below got stuck
  store.remove('watch:youtube'); // Keep watching no longer supports YouTube
  store.remove('gacc:seen');     // the old Gmail-page account list (accounts now come from Gmail's feed)
  retireTabGroupsData();         // the removed Tab groups widget's saved copies, and the old updater's folder handle
  refreshUpdaterMeta({ notifyRecovery: true }); // load saved folder state + detect any interrupted update journal
  const got = await store.get('state');
  if (!got || typeof got !== 'object') throw new Error('Unable to read saved Lumina Tab storage');
  const isFreshInstall = got.state == null;
  if (!isFreshInstall && (!Array.isArray(got.state?.profiles) || got.state.profiles.length === 0)) {
    throw new Error('Saved Lumina Tab state is missing valid profiles; refusing to overwrite with defaults');
  }
  const firstNotes = !isFreshInstall && !got.state?.notesAdded; // Notes was just added to the bar: keep that
  const missingShared = !isFreshInstall && !got.state?.shared;
  const needsV12Migration = !isFreshInstall && (!got.state?.minimalModeMigrated || !got.state?.v12DefaultsInstalled || !got.state?.v12GamingQhdAdded);
  state = normalize(isFreshInstall ? freshState() : got.state);
  // Apply visibility modes immediately upon reading state so there is zero flash of the opposite state.
  document.body.dataset.mode = state.activeProfile;
  applyHeaderVisibility();
  applyDockControlsVisibility();
  applyToolbarVisibility();
  applyWidgetsShown();
  // Resolve "On each new tab" / overdue timed slideshow BEFORE the first wallpaper or clock render
  // so the new tab opens directly on the target wallpaper with zero flash or clock jump.
  const preBootChanged = await runSlideshowOnOpen({ preBoot: true }).catch(() => false);
  if (isFreshInstall || state !== got.state || firstNotes || missingShared || needsV12Migration || preBootChanged) {
    await store.set({ state });
  }
  // Load every mode's and shared setup's icons before widgets draw, so app folders show real icons, not letters.
  await loadIcons([...(state.shared?.apps || []), ...state.profiles.flatMap((p) => p.apps || [])]);
  applyTypeStyle();
  initSettings();
  applyWallpaper();
  applyNight();
  applySearchOn(); searchUI.refresh();
  tick();
  renderProfiles();
  await renderDock();
  // The widgets' area ends above the bar and Keep watching: lay them out once those are drawn.
  await renderContinue().catch(() => {});
  showWidgetsFirst();
  refreshWeather();
  addGoogleFolder();
  setTimeout(() => showUpdate(), 1500); // after the page has settled

  setTimeout(() => { booted = true; }, 600);
  // Notes opens from its tile, search or a folder via #notes.
  const notesFromHash = () => {
    if (location.hash !== '#notes') return;
    history.replaceState(null, '', location.pathname + location.search);
    openNotes();
  };
  addEventListener('hashchange', notesFromHash);
  notesFromHash();
  // Keep several open tabs in sync, and pick up Prime Video progress live.
  store.onChange(async (changes) => {
    if (Object.keys(changes).some((k) => k.startsWith('watch:') && k !== 'watch:netflix-art')) renderContinue();
    const { scopeKey } = slideshowScope();
    const ssKey = slideshowStateKey(scopeKey);
    if (changes[ssKey]) {
      const nextRt = changes[ssKey].newValue || (await store.get(ssKey).catch(() => ({})))[ssKey];
      if (nextRt?.activeId) {
        slideshowRuntime = nextRt;
        if (nextRt.activeId !== (profile().wallpaper || FALLBACK_WALL_ID) && !document.hidden) {
          useWallpaper(nextRt.activeId, { fromCollection: true });
          if (sdlg.open) { renderWallGrid(); renderCollectionsPanel(); renderSlideshowPanel(); }
        }
        scheduleSlideshowTimer();
      }
    }
    if (!changes.state || selfWrite) return;
    const fresh = (await store.get('state')).state;
    if (!fresh) return;
    state = normalize(fresh);
    applyTypeStyle();
    renderContinue();
    refreshWeather();
    applyWallpaper();
    syncAdvanced();
    if (sdlg.open) settingsUI.refresh();
    document.body.dataset.mode = state.activeProfile;
    iconCache.clear();
    applyNight();
    applyWidgetsShown();
    applyToolbarVisibility();
    applyHeaderVisibility();
    applyDockControlsVisibility();
    applySearchOn();
    searchUI.refresh();
    renderProfiles();
    if (!document.activeElement?.closest?.('.widget')) widgets.reset();
    if (!document.querySelector('dialog[open]')) renderDock();
    loadIcons([...(state.shared?.apps || []), ...state.profiles.flatMap((p) => p.apps || [])]); // folders in other spots catch up too
  });
}
// If Lumina Tab can't start (saved data damaged in some unexpected way), show a way out instead of
// a blank new tab: save a copy of what's there, or start fresh. Notes and wallpapers are kept.
function showRecovery(err) {
  note('Lumina Tab could not start', err);
  if (document.getElementById('ltRecover')) return;
  const box = document.createElement('div');
  box.id = 'ltRecover';
  box.className = 'lt-recover';
  box.innerHTML = `<div class="lt-recover-card" role="alertdialog" aria-labelledby="ltRecoverTitle">
      <h2 id="ltRecoverTitle">Lumina Tab couldn’t start</h2>
      <p>Your saved setup looks damaged. You can save a copy of it, then start fresh. Your notes and wallpapers stay.</p>
      <div class="lt-recover-btns"><button type="button" data-k="save">Save a copy</button><button type="button" class="primary" data-k="fresh">Start fresh</button></div>
    </div>`;
  box.querySelector('[data-k="save"]').addEventListener('click', async () => {
    const all = await store.getAll().catch(() => ({}));
    const url = URL.createObjectURL(new Blob([JSON.stringify(all, null, 1)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lumina-tab-damaged-setup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
  box.querySelector('[data-k="fresh"]').addEventListener('click', async () => {
    const old = (await store.get('state').catch(() => ({}))).state;
    await store.set({ 'broken:state': old ?? null, state: freshState() });
    location.reload();
  });
  document.body.append(box);
}

boot().catch(showRecovery);

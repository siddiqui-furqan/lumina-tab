// Wallpaper Collections & Automatic Slideshow engine for Lumina Tab.
// Pure, DOM-free logic with injectable storage & locking so it works cleanly in both
// Chrome MV3 extension pages and Node unit tests.

export const DEFAULT_COLLECTION_ID = 'col_lumina_horizon';
export const DEFAULT_WALLPAPER_IDS = [
  'lumina-cerro',
  'lumina-solstice',
  'lumina-lofoten',
  'lumina-alpine-night',
  'lumina-alps',
];

export const DEFAULT_SLIDESHOW_INTERVALS = [5, 10, 15, 30, 60];
export const MIN_INTERVAL_MINUTES = 1;
export const MAX_INTERVAL_MINUTES = 1440;
export const SLIDESHOW_STATE_PREFIX = 'slideshow:state:';

export function makeDefaultCollection(now = Date.now()) {
  return {
    id: DEFAULT_COLLECTION_ID,
    name: 'Lumina Horizon',
    description: 'Five original alpine, desert, and Nordic horizons crafted for Lumina Tab.',
    builtin: true,
    items: [...DEFAULT_WALLPAPER_IDS],
    createdAt: now,
    updatedAt: now,
  };
}

export function makeDefaultSlideshow() {
  return {
    collectionId: DEFAULT_COLLECTION_ID,
    mode: 'manual', // 'manual' | 'timed' | 'newtab'
    intervalMinutes: 15,
    order: 'sequential', // 'sequential' | 'random'
    avoidRepeat: true,
    paused: false,
  };
}

export function normalizeSlideshow(raw) {
  const base = makeDefaultSlideshow();
  if (!raw || typeof raw !== 'object') return base;
  const mode = raw.mode === 'timed' || raw.mode === 'newtab' ? raw.mode : 'manual';
  const order = raw.order === 'random' ? 'random' : 'sequential';
  const intervalRaw = Number(raw.intervalMinutes);
  const intervalMinutes = Number.isFinite(intervalRaw)
    ? Math.max(MIN_INTERVAL_MINUTES, Math.min(MAX_INTERVAL_MINUTES, Math.round(intervalRaw)))
    : base.intervalMinutes;
  return {
    collectionId: typeof raw.collectionId === 'string' && raw.collectionId.trim() ? raw.collectionId : DEFAULT_COLLECTION_ID,
    mode,
    intervalMinutes,
    order,
    avoidRepeat: raw.avoidRepeat !== false,
    paused: !!raw.paused,
  };
}

function makeCollectionId() {
  return 'col_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

/** Ensure state.wallCollections exists and contains the default collection (without losing user changes). */
export function ensureCollections(rawCollections, now = Date.now()) {
  const list = Array.isArray(rawCollections)
    ? rawCollections
        .filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && c.id.trim())
        .map((c) => ({
          id: c.id,
          name: String(c.name || 'Collection').trim().slice(0, 48) || 'Collection',
          description: String(c.description || '').trim().slice(0, 160),
          builtin: !!c.builtin,
          items: Array.isArray(c.items)
            ? [...new Set(c.items.filter((id) => typeof id === 'string' && id.trim()))]
            : [],
          createdAt: Number.isFinite(c.createdAt) ? c.createdAt : now,
          updatedAt: Number.isFinite(c.updatedAt) ? c.updatedAt : now,
        }))
    : [];

  if (!list.some((c) => c.id === DEFAULT_COLLECTION_ID)) {
    list.unshift(makeDefaultCollection(now));
  }
  return list;
}

export function getCollection(collections, id) {
  const list = ensureCollections(collections);
  return list.find((c) => c.id === id) || list.find((c) => c.id === DEFAULT_COLLECTION_ID) || list[0] || null;
}

export function createCollection(collections, { name, description = '', items = [] } = {}, now = Date.now()) {
  const cleanName = String(name || '').trim().slice(0, 48);
  if (!cleanName) throw new Error('Collection name is required.');
  const next = ensureCollections(collections, now).map((c) => ({ ...c, items: [...c.items] }));
  const col = {
    id: makeCollectionId(),
    name: cleanName,
    description: String(description || '').trim().slice(0, 160),
    builtin: false,
    items: [...new Set((items || []).filter((id) => typeof id === 'string' && id.trim()))],
    createdAt: now,
    updatedAt: now,
  };
  next.push(col);
  return { collections: next, collection: col };
}

export function renameCollection(collections, id, name, description, now = Date.now()) {
  const cleanName = String(name || '').trim().slice(0, 48);
  if (!cleanName) throw new Error('Collection name is required.');
  const next = ensureCollections(collections, now).map((c) => {
    if (c.id !== id) return { ...c, items: [...c.items] };
    return {
      ...c,
      name: cleanName,
      description: description !== undefined ? String(description || '').trim().slice(0, 160) : c.description,
      updatedAt: now,
    };
  });
  return next;
}

export function deleteCollection(collections, id, now = Date.now()) {
  if (id === DEFAULT_COLLECTION_ID) throw new Error('The default collection cannot be deleted.');
  return ensureCollections(collections, now)
    .filter((c) => c.id !== id)
    .map((c) => ({ ...c, items: [...c.items] }));
}

export function addWallpaperToCollection(collections, collectionId, wallId, now = Date.now()) {
  if (typeof wallId !== 'string' || !wallId.trim()) return ensureCollections(collections, now);
  return ensureCollections(collections, now).map((c) => {
    if (c.id !== collectionId) return { ...c, items: [...c.items] };
    if (c.items.includes(wallId)) return { ...c, items: [...c.items] };
    return { ...c, items: [...c.items, wallId], updatedAt: now };
  });
}

export function removeWallpaperFromCollection(collections, collectionId, wallId, now = Date.now()) {
  return ensureCollections(collections, now).map((c) => {
    if (c.id !== collectionId) return { ...c, items: [...c.items] };
    return { ...c, items: c.items.filter((x) => x !== wallId), updatedAt: now };
  });
}

export function removeWallpaperFromAllCollections(collections, wallId, now = Date.now()) {
  return ensureCollections(collections, now).map((c) => {
    if (!c.items.includes(wallId)) return { ...c, items: [...c.items] };
    return { ...c, items: c.items.filter((x) => x !== wallId), updatedAt: now };
  });
}

export function reorderCollectionItems(collections, collectionId, fromIndex, toIndex, now = Date.now()) {
  return ensureCollections(collections, now).map((c) => {
    if (c.id !== collectionId) return { ...c, items: [...c.items] };
    const items = [...c.items];
    if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length || fromIndex === toIndex) {
      return { ...c, items };
    }
    const [moved] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, moved);
    return { ...c, items, updatedAt: now };
  });
}

/** Return valid, existing wallpaper IDs from a collection (filtering out deleted custom refs). */
export function resolveCollectionItems(collection, availableIds) {
  if (!collection || !Array.isArray(collection.items)) return [];
  const validSet = availableIds instanceof Set ? availableIds : new Set(availableIds || []);
  return collection.items.filter((id) => validSet.has(id));
}

/**
 * Pick the next wallpaper ID from `items` respecting order, avoidRepeat, and currentId.
 * Returns { id, index } or null if the collection is empty.
 */
export function pickNextWallpaper(items, { currentId = null, lastId = null, order = 'sequential', avoidRepeat = true, rng = Math.random } = {}) {
  if (!Array.isArray(items) || items.length === 0) return null;
  if (items.length === 1) return { id: items[0], index: 0 };

  if (order === 'random') {
    let pool = items.map((id, index) => ({ id, index }));
    if (avoidRepeat && currentId) {
      const filtered = pool.filter((p) => p.id !== currentId);
      if (filtered.length > 0) pool = filtered;
    }
    if (avoidRepeat && pool.length > 1 && lastId) {
      const filtered = pool.filter((p) => p.id !== lastId);
      if (filtered.length > 0) pool = filtered;
    }
    const pickIdx = Math.max(0, Math.min(pool.length - 1, Math.floor(rng() * pool.length)));
    return pool[pickIdx];
  }

  // Sequential
  const curIdx = currentId ? items.indexOf(currentId) : -1;
  const nextIdx = (curIdx + 1) % items.length;
  return { id: items[nextIdx], index: nextIdx };
}

export function slideshowStateKey(scopeKey) {
  return SLIDESHOW_STATE_PREFIX + String(scopeKey || 'shared');
}

export function computeNextChangeAt(now, intervalMinutes) {
  const mins = Math.max(MIN_INTERVAL_MINUTES, Math.min(MAX_INTERVAL_MINUTES, Number(intervalMinutes) || 15));
  return now + mins * 60_000;
}

/**
 * Coordinate a slideshow rotation across multiple open New Tabs without race conditions.
 * Uses navigator.locks when available, plus a revision/timestamp guard in storage.
 *
 * reason: 'manual' | 'timed' | 'newtab'
 */
export async function coordinateSlideshowAdvance({
  scopeKey = 'shared',
  items = [],
  slideshow,
  currentId = null,
  reason = 'manual',
  now = Date.now(),
  store,
  rng = Math.random,
  locks = typeof navigator !== 'undefined' ? navigator.locks : null,
  tabId = Math.random().toString(36).slice(2, 8),
}) {
  const cfg = normalizeSlideshow(slideshow);
  if (!Array.isArray(items) || items.length === 0) {
    return { changed: false, id: currentId, state: null, reason: 'empty' };
  }
  if (reason !== 'manual' && (cfg.paused || cfg.mode === 'manual')) {
    return { changed: false, id: currentId, state: null, reason: 'inactive' };
  }

  const key = slideshowStateKey(scopeKey);
  const run = async () => {
    const got = await store.get(key);
    const prev = got?.[key] && typeof got[key] === 'object' ? got[key] : null;
    const prevValidId = prev?.activeId && items.includes(prev.activeId) ? prev.activeId : (currentId && items.includes(currentId) ? currentId : null);

    // Timed mode: skip if another tab already rotated before the next due timestamp.
    if (reason === 'timed' && prev?.nextChangeAt && now < prev.nextChangeAt && prevValidId) {
      return { changed: false, id: prevValidId, state: prev, reason: 'not-due' };
    }

    // Also guard against a tiny lock race if no Web Locks API exists.
    if (!locks && prev?.lockUntil && now < prev.lockUntil && prev.lockOwner !== tabId && reason !== 'manual') {
      return { changed: false, id: prevValidId || items[0], state: prev, reason: 'locked' };
    }

    const picked = pickNextWallpaper(items, {
      currentId: prevValidId || currentId,
      lastId: prev?.lastId || null,
      order: cfg.order,
      avoidRepeat: cfg.avoidRepeat,
      rng,
    });
    if (!picked) return { changed: false, id: currentId, state: prev, reason: 'empty' };

    const nextState = {
      activeId: picked.id,
      lastId: prevValidId || currentId || null,
      index: picked.index,
      collectionId: cfg.collectionId,
      lastChangedAt: now,
      nextChangeAt: cfg.mode === 'timed' ? computeNextChangeAt(now, cfg.intervalMinutes) : null,
      revision: (Number(prev?.revision) || 0) + 1,
      lockOwner: null,
      lockUntil: 0,
    };

    await store.set({ [key]: nextState });
    return { changed: true, id: picked.id, state: nextState, reason };
  };

  if (locks && typeof locks.request === 'function') {
    let result = null;
    await locks.request(`lumina-slideshow-${scopeKey}`, { ifAvailable: true }, async (lock) => {
      if (!lock) {
        const got = await store.get(key);
        const prev = got?.[key] || null;
        result = { changed: false, id: prev?.activeId || currentId, state: prev, reason: 'locked' };
        return;
      }
      result = await run();
    });
    return result;
  }

  return run();
}

export function formatIntervalLabel(mins) {
  const m = Math.round(Number(mins) || 15);
  if (m === 60) return '1 hour';
  if (m > 60 && m % 60 === 0) return `${m / 60} hours`;
  return `${m} min`;
}

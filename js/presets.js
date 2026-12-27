// Widget Preset System: built-in arrangements and user-created presets.
// Uses live grid dimensions at application time to pack widgets naturally from the top-left
// without overlapping, clipping outside valid bounds, or depending on hardcoded pixel coordinates.

const uid = () => Math.random().toString(36).slice(2, 10);
const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

const SIZE_CELLS = { '2x2': [2, 2], '2x4': [2, 4], '4x2': [4, 2], '4x4': [4, 4], '6x4': [4, 4] };
const ALL_SIZES = ['2x2', '2x4', '4x2', '4x4', 'full'];

export const BUILTIN_PRESETS = [
  {
    id: 'builtin:minimal',
    name: 'Minimal',
    builtIn: true,
    description: 'Sticky note and quick checklist',
    widgetsShown: true,
    widgets: [
      { type: 'capture', size: '2x2', bg: 'glass', showName: false },
      { type: 'todo', size: '2x2', bg: 'glass', showName: true },
    ],
  },
  {
    id: 'builtin:focus',
    name: 'Focus',
    builtIn: true,
    description: 'Pomodoro timer, task list, and scratchpad',
    widgetsShown: true,
    widgets: [
      { type: 'pomodoro', size: '2x2', bg: 'dark', showName: false },
      { type: 'todo', size: '2x4', bg: 'glass', showName: true },
      { type: 'capture', size: '2x2', bg: 'glass', showName: false },
    ],
  },
  {
    id: 'builtin:productivity',
    name: 'Productivity',
    builtIn: true,
    description: 'Tasks, calendar, notes, and bookmarks',
    widgetsShown: true,
    widgets: [
      { type: 'todo', size: '4x2', bg: 'glass', showName: true },
      { type: 'calendar', size: '2x2', bg: 'glass', showName: false },
      { type: 'bookmarkfolders', size: '4x2', bg: 'glass', showName: false },
      { type: 'notes', size: '2x2', bg: 'glass', showName: false },
    ],
  },
  {
    id: 'builtin:dashboard',
    name: 'Dashboard',
    builtIn: true,
    description: 'Weather forecast, world clock, tasks, and notes',
    widgetsShown: true,
    widgets: [
      { type: 'forecast', size: '4x2', bg: 'glass', showName: false },
      { type: 'todo', size: '4x2', bg: 'glass', showName: true },
      { type: 'worldclock', size: '4x2', bg: 'glass', showName: false },
      { type: 'notes', size: '4x2', bg: 'glass', showName: false },
    ],
  },
  {
    id: 'builtin:personal',
    name: 'Personal',
    builtIn: true,
    description: 'Sticky note, notes, calendar, and bookmarks',
    widgetsShown: true,
    widgets: [
      { type: 'capture', size: '2x2', bg: 'glass', showName: false },
      { type: 'notes', size: '2x2', bg: 'glass', showName: false },
      { type: 'bookmarkfolders', size: '2x2', bg: 'glass', showName: false },
      { type: 'calendar', size: '2x2', bg: 'glass', showName: false },
    ],
  },
];

function normalizeSize(rawSize, spec, gridAcross) {
  const allowed = ALL_SIZES.filter((id) => (spec?.sizes ? spec.sizes.includes(id) : id !== '2x4'));
  let size = allowed.includes(rawSize) ? rawSize : (spec?.size && allowed.includes(spec.size) ? spec.size : allowed[0] || '4x2');
  // Respect minimum/maximum grid bounds: shrink width if viewport has fewer columns than the widget requests
  if (size !== 'full') {
    const [cw] = SIZE_CELLS[size] || [4, 2];
    if (cw > gridAcross && allowed.includes('2x2')) size = '2x2';
  }
  return size;
}

function cellsForWidget(size, gridAcross) {
  if (size === 'full') return [Math.max(2, gridAcross), 1];
  const [cw, ch] = SIZE_CELLS[size] || [4, 2];
  return [Math.min(cw, Math.max(2, gridAcross)), ch];
}

function fitsAt(taken, maxCols, maxRows, gx, gy, cw, ch) {
  if (gx < 0 || gy < 0 || gx + cw > maxCols || gy + ch > maxRows) return false;
  for (let x = gx; x < gx + cw; x++) {
    for (let y = gy; y < gy + ch; y++) {
      if (taken.has(`${x},${y}`)) return false;
    }
  }
  return true;
}

function markTaken(taken, gx, gy, cw, ch) {
  for (let x = gx; x < gx + cw; x++) {
    for (let y = gy; y < gy + ch; y++) taken.add(`${x},${y}`);
  }
}

function findSpotInRect(taken, minX, maxX, minY, maxY, cw, ch) {
  for (let gy = minY; gy + ch <= maxY; gy++) {
    for (let gx = minX; gx + cw <= maxX; gx++) {
      if (fitsAt(taken, maxX, maxY, gx, gy, cw, ch)) return { x: gx, y: gy };
    }
  }
  return null;
}

/**
 * Pack widget items cleanly using the current grid dimensions:
 *  - Built-in presets pack from the top-left into a balanced edge cluster before spilling to the rest of the grid.
 *  - Presets with more widgets than fit in the initial visible area overflow cleanly into extra columns/rows without overlap.
 *  - Custom presets preserve valid non-overlapping positions when they fit the target grid, and repack anything out of bounds.
 */
export function packWidgets(widgets, gridMetrics, { preservePositions = false } = {}) {
  const across = Math.max(4, gridMetrics?.across || 14);
  const rows = Math.max(2, gridMetrics?.rows || 6);
  const left = gridMetrics?.left ?? 24;
  const top = gridMetrics?.top ?? 80;
  const pitch = gridMetrics?.pitch || 80;
  const pitchY = gridMetrics?.pitchY || 80;
  const winW = Math.max(320, gridMetrics?.innerWidth || (left * 2 + across * pitch));
  const winH = Math.max(320, gridMetrics?.innerHeight || (top + rows * pitchY + 120));

  const taken = new Set();
  const maxCols = across * 2;
  const maxItemW = widgets.reduce((m, w) => Math.max(m, cellsForWidget(w.size, across)[0]), 2);
  const totalArea = widgets.reduce((sum, w) => {
    const [cw, ch] = cellsForWidget(w.size, across);
    return sum + cw * ch;
  }, 0);
  const targetRows = Math.max(2, Math.min(rows, 4));
  const rawBand = Math.ceil(totalArea / targetRows);
  const evenBand = rawBand + (rawBand % 2);
  // Keep built-in clusters compact along the top-left edge so large monitors don't spread widgets into the middle
  const bandCols = Math.min(across, Math.max(4, maxItemW, Math.min(10, evenBand)));

  const pending = [];
  for (let idx = 0; idx < widgets.length; idx++) {
    const w = widgets[idx];
    const [cw, ch] = cellsForWidget(w.size, across);
    if (preservePositions && w.gx != null && w.gy != null && fitsAt(taken, across, rows, w.gx, w.gy, cw, ch)) {
      markTaken(taken, w.gx, w.gy, cw, ch);
      w.order = idx;
      w.x = Math.max(0.01, Math.min(0.92, (left + w.gx * pitch) / winW));
      w.y = Math.max(0.05, Math.min(0.88, (top + w.gy * pitchY) / winH));
    } else {
      pending.push({ w, idx, cw, ch });
    }
  }

  let extraY = rows;
  for (const { w, idx, cw, ch } of pending) {
    // 1. Preferred top-left compact band within visible rows
    let spot = findSpotInRect(taken, 0, bandCols, 0, rows, cw, ch);
    // 2. Remaining visible area columns
    if (!spot) spot = findSpotInRect(taken, 0, across, 0, rows, cw, ch);
    // 3. Overflow horizontally (handled by widget layer horizontal scroll)
    if (!spot && maxCols > across) spot = findSpotInRect(taken, across, maxCols, 0, rows, cw, ch);
    // 4. Overflow vertically below visible rows as last resort
    if (!spot) {
      spot = findSpotInRect(taken, 0, across, rows, extraY + ch + 4, cw, ch);
      if (spot) extraY = Math.max(extraY, spot.y + ch);
    }
    if (!spot) spot = { x: 0, y: extraY };
    markTaken(taken, spot.x, spot.y, cw, ch);
    w.gx = spot.x;
    w.gy = spot.y;
    w.order = idx;
    w.dock = 'free';
    w.x = Math.max(0.01, Math.min(0.92, (left + spot.x * pitch) / winW));
    w.y = Math.max(0.05, Math.min(0.88, (top + spot.y * pitchY) / winH));
  }

  return widgets;
}

function sanitizeWidgetSnapshot(w) {
  if (!w || typeof w !== 'object' || typeof w.type !== 'string') return null;
  const data = w.data && typeof w.data === 'object' ? clone(w.data) : {};
  if (w.type === 'agenda' && data.url) delete data.url;
  return {
    type: w.type,
    size: typeof w.size === 'string' ? w.size : '4x2',
    sz: typeof w.sz === 'number' ? w.sz : 2,
    dock: typeof w.dock === 'string' ? w.dock : 'free',
    ...(typeof w.gx === 'number' ? { gx: w.gx } : {}),
    ...(typeof w.gy === 'number' ? { gy: w.gy } : {}),
    ...(typeof w.x === 'number' ? { x: w.x } : {}),
    ...(typeof w.y === 'number' ? { y: w.y } : {}),
    ...(typeof w.bg === 'string' ? { bg: w.bg } : {}),
    ...(typeof w.showName === 'boolean' ? { showName: w.showName } : {}),
    data,
  };
}

/** Create a user preset object from the active setup's widget list and visibility. */
export function createCustomPreset(name, widgetList, widgetsShown = true, gridMetrics = null) {
  const cleanName = String(name || '').trim().slice(0, 40);
  if (!cleanName) throw new Error('Preset name is required');
  const now = Date.now();
  return {
    id: 'pr_' + uid(),
    name: cleanName,
    builtIn: false,
    createdAt: now,
    updatedAt: now,
    ...(gridMetrics?.across ? { savedAcross: gridMetrics.across } : {}),
    widgetsShown: widgetsShown !== false,
    widgets: (Array.isArray(widgetList) ? widgetList : []).map(sanitizeWidgetSnapshot).filter(Boolean),
  };
}

/** Validate a preset against currently registered widget types, returning valid items + skipped types. */
export function validatePreset(preset, widgetTypes, gridMetrics = null) {
  if (!preset || typeof preset !== 'object' || typeof preset.name !== 'string' || !Array.isArray(preset.widgets)) {
    throw new Error('Invalid widget preset');
  }
  const across = Math.max(4, gridMetrics?.across || 14);
  const valid = [];
  const skipped = [];
  for (const raw of preset.widgets) {
    const snap = sanitizeWidgetSnapshot(raw);
    if (!snap) continue;
    const spec = widgetTypes?.[snap.type];
    if (!spec) {
      skipped.push(snap.type);
      continue;
    }
    const size = normalizeSize(snap.size, spec, across);
    const baseData = typeof spec.create === 'function' ? spec.create() : {};
    const mergedData = { ...baseData, ...(snap.data || {}) };
    valid.push({
      id: 'w_' + uid(),
      type: snap.type,
      dock: 'free',
      sz: 2,
      size,
      ...(!preset.builtIn && typeof snap.gx === 'number' ? { gx: snap.gx } : {}),
      ...(!preset.builtIn && typeof snap.gy === 'number' ? { gy: snap.gy } : {}),
      ...(!preset.builtIn && typeof snap.x === 'number' ? { x: snap.x } : {}),
      ...(!preset.builtIn && typeof snap.y === 'number' ? { y: snap.y } : {}),
      ...(typeof snap.bg === 'string' ? { bg: snap.bg } : {}),
      ...(typeof snap.showName === 'boolean' ? { showName: snap.showName } : spec.hideName ? { showName: false } : {}),
      data: mergedData,
    });
  }
  packWidgets(valid, gridMetrics, { preservePositions: !preset.builtIn });
  return {
    widgetsShown: preset.widgetsShown !== false,
    widgets: valid,
    skipped,
  };
}

/** Summarize a preset for safe preview before applying (widget names, counts, and missing types). */
export function describePreset(preset, widgetTypes) {
  if (!preset || typeof preset !== 'object' || !Array.isArray(preset.widgets)) {
    return { name: 'Preset', total: 0, supported: [], skipped: [] };
  }
  const supported = [];
  const skipped = [];
  for (const raw of preset.widgets) {
    if (!raw || typeof raw !== 'object' || typeof raw.type !== 'string') continue;
    const spec = widgetTypes?.[raw.type];
    if (!spec) {
      skipped.push(raw.type);
    } else {
      supported.push({
        type: raw.type,
        name: spec.name || raw.type,
        size: raw.size || spec.size || '2x2',
      });
    }
  }
  return {
    name: preset.name || 'Preset',
    description: preset.description || '',
    total: supported.length,
    supported,
    skipped: [...new Set(skipped)],
  };
}

/** Capture a deep snapshot of the target setup's widgets & visibility for instant undo/recovery. */
export function snapshotWidgets(setupObj, settingsObj = null, scopeId = 'shared') {
  return {
    scopeId,
    at: Date.now(),
    widgetsShown: settingsObj ? settingsObj.widgetsShown !== false : true,
    widgets: clone(Array.isArray(setupObj?.widgets) ? setupObj.widgets : []),
  };
}

/** Restore a previously captured widget snapshot back into the matching setup. */
export function restoreWidgetsSnapshot(snapshot, setupObj, settingsObj = null) {
  if (!snapshot || !setupObj || !Array.isArray(snapshot.widgets)) return false;
  setupObj.widgets = clone(snapshot.widgets);
  if (settingsObj && typeof snapshot.widgetsShown === 'boolean') {
    settingsObj.widgetsShown = snapshot.widgetsShown;
  }
  return true;
}

/**
 * Apply a validated preset into the target setup (`setup()`) and settings without touching unrelated state.
 * `mode`: 'replace' (replaces current widgets) | 'append' (adds preset widgets alongside existing ones).
 */
export function applyPreset(preset, { setupObj, settingsObj, widgetTypes, gridMetrics = null, mode = 'replace' }) {
  const validated = validatePreset(preset, widgetTypes, gridMetrics);
  if (mode === 'append') {
    const existing = Array.isArray(setupObj.widgets) ? clone(setupObj.widgets) : [];
    const combined = [...existing, ...validated.widgets];
    packWidgets(combined, gridMetrics, { preservePositions: true });
    setupObj.widgets = combined;
    if (settingsObj && validated.widgetsShown) settingsObj.widgetsShown = true;
    return {
      widgetsShown: settingsObj ? settingsObj.widgetsShown !== false : true,
      widgets: combined,
      added: validated.widgets.length,
      skipped: validated.skipped,
      mode: 'append',
    };
  }
  setupObj.widgets = validated.widgets;
  if (settingsObj) settingsObj.widgetsShown = validated.widgetsShown;
  return { ...validated, mode: 'replace' };
}

export function renameCustomPreset(presets, id, newName) {
  const clean = String(newName || '').trim().slice(0, 40);
  if (!clean) throw new Error('Preset name cannot be empty');
  const item = (presets || []).find((p) => p.id === id && !p.builtIn);
  if (!item) throw new Error('Preset not found');
  item.name = clean;
  item.updatedAt = Date.now();
  return item;
}

export function deleteCustomPreset(presets, id) {
  const list = Array.isArray(presets) ? presets : [];
  return list.filter((p) => p.id !== id);
}

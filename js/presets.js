// Widget Preset System: built-in arrangements and user-created presets.
// Saves and restores widget selections, visibility, grid/free positions, sizes, themes, and configurations
// while respecting shared vs separate setups and leaving dock apps, wallpapers, clocks, and auth untouched.

const uid = () => Math.random().toString(36).slice(2, 10);

const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

export const BUILTIN_PRESETS = [
  {
    id: 'builtin:minimal',
    name: 'Minimal',
    builtIn: true,
    description: 'Sticky note and quick checklist',
    widgetsShown: true,
    widgets: [
      { type: 'capture', size: '2x2', gx: 0, gy: 0, x: 0.02, y: 0.14, bg: 'glass', showName: false },
      { type: 'todo', size: '2x2', gx: 12, gy: 0, x: 0.82, y: 0.14, bg: 'glass', showName: true },
    ],
  },
  {
    id: 'builtin:focus',
    name: 'Focus',
    builtIn: true,
    description: 'Pomodoro timer, task list, and scratchpad',
    widgetsShown: true,
    widgets: [
      { type: 'pomodoro', size: '2x2', gx: 0, gy: 0, x: 0.02, y: 0.14, bg: 'dark', showName: false },
      { type: 'todo', size: '2x4', gx: 0, gy: 2, x: 0.02, y: 0.42, bg: 'glass', showName: true },
      { type: 'capture', size: '2x2', gx: 12, gy: 0, x: 0.82, y: 0.14, bg: 'glass', showName: false },
    ],
  },
  {
    id: 'builtin:productivity',
    name: 'Productivity',
    builtIn: true,
    description: 'Tasks, calendar, notes, and bookmarks',
    widgetsShown: true,
    widgets: [
      { type: 'todo', size: '4x2', gx: 0, gy: 0, x: 0.02, y: 0.14, bg: 'glass', showName: true },
      { type: 'calendar', size: '2x2', gx: 0, gy: 2, x: 0.02, y: 0.42, bg: 'glass', showName: false },
      { type: 'notes', size: '2x2', gx: 2, gy: 2, x: 0.16, y: 0.42, bg: 'glass', showName: false },
      { type: 'bookmarkfolders', size: '4x2', gx: 10, gy: 0, x: 0.72, y: 0.14, bg: 'glass', showName: false },
    ],
  },
  {
    id: 'builtin:dashboard',
    name: 'Dashboard',
    builtIn: true,
    description: 'Weather forecast, world clock, tasks, and notes',
    widgetsShown: true,
    widgets: [
      { type: 'forecast', size: '4x2', gx: 0, gy: 0, x: 0.02, y: 0.14, bg: 'glass', showName: false },
      { type: 'worldclock', size: '4x2', gx: 0, gy: 2, x: 0.02, y: 0.42, bg: 'glass', showName: false },
      { type: 'todo', size: '4x2', gx: 10, gy: 0, x: 0.72, y: 0.14, bg: 'glass', showName: true },
      { type: 'notes', size: '4x2', gx: 10, gy: 2, x: 0.72, y: 0.42, bg: 'glass', showName: false },
    ],
  },
  {
    id: 'builtin:personal',
    name: 'Personal',
    builtIn: true,
    description: 'Sticky note, notes, calendar, and bookmarks',
    widgetsShown: true,
    widgets: [
      { type: 'capture', size: '2x2', gx: 0, gy: 0, x: 0.02, y: 0.14, bg: 'glass', showName: false },
      { type: 'notes', size: '2x2', gx: 2, gy: 0, x: 0.16, y: 0.14, bg: 'glass', showName: false },
      { type: 'bookmarkfolders', size: '2x2', gx: 10, gy: 0, x: 0.72, y: 0.14, bg: 'glass', showName: false },
      { type: 'calendar', size: '2x2', gx: 12, gy: 0, x: 0.84, y: 0.14, bg: 'glass', showName: false },
    ],
  },
];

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
export function createCustomPreset(name, widgetList, widgetsShown = true) {
  const cleanName = String(name || '').trim().slice(0, 40);
  if (!cleanName) throw new Error('Preset name is required');
  const now = Date.now();
  return {
    id: 'pr_' + uid(),
    name: cleanName,
    builtIn: false,
    createdAt: now,
    updatedAt: now,
    widgetsShown: widgetsShown !== false,
    widgets: (Array.isArray(widgetList) ? widgetList : []).map(sanitizeWidgetSnapshot).filter(Boolean),
  };
}

/** Validate a preset against currently registered widget types, returning valid items + skipped types. */
export function validatePreset(preset, widgetTypes) {
  if (!preset || typeof preset !== 'object' || typeof preset.name !== 'string' || !Array.isArray(preset.widgets)) {
    throw new Error('Invalid widget preset');
  }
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
    const baseData = typeof spec.create === 'function' ? spec.create() : {};
    const mergedData = { ...baseData, ...(snap.data || {}) };
    valid.push({
      id: 'w_' + uid(),
      type: snap.type,
      dock: snap.dock || 'free',
      sz: snap.sz || 2,
      size: snap.size || spec.size || '4x2',
      ...(typeof snap.gx === 'number' ? { gx: snap.gx } : {}),
      ...(typeof snap.gy === 'number' ? { gy: snap.gy } : {}),
      ...(typeof snap.x === 'number' ? { x: snap.x } : {}),
      ...(typeof snap.y === 'number' ? { y: snap.y } : {}),
      ...(typeof snap.bg === 'string' ? { bg: snap.bg } : {}),
      ...(typeof snap.showName === 'boolean' ? { showName: snap.showName } : spec.hideName ? { showName: false } : {}),
      data: mergedData,
    });
  }
  return {
    widgetsShown: preset.widgetsShown !== false,
    widgets: valid,
    skipped,
  };
}

/** Apply a validated preset into the target setup (`setup()`) and settings without touching unrelated state. */
export function applyPreset(preset, { setupObj, settingsObj, widgetTypes }) {
  const validated = validatePreset(preset, widgetTypes);
  setupObj.widgets = validated.widgets;
  if (settingsObj) settingsObj.widgetsShown = validated.widgetsShown;
  return validated;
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

// The icon library: one set of line icons for every picker in Lumina Tab (modes, the tab icon,
// anywhere else an icon can be chosen). Each icon is a 24×24 stroked SVG, drawn in the same style
// as the rest of the app. Saved choices store the icon's key, so adding icons never breaks old picks.

const S = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON_CATEGORIES = [
  ['general', 'General'],
  ['productivity', 'Productivity'],
  ['work', 'Work'],
  ['entertainment', 'Entertainment'],
  ['media', 'Media'],
  ['system', 'System'],
  ['tools', 'Tools'],
  ['lifestyle', 'Lifestyle'],
];

// key: [category, keywords, svg body]
const ICONS = {
  // General
  star: ['general', 'favourite star', '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>'],
  heart: ['general', 'love favourite', '<path d="M12 20s-7.5-4.6-7.5-10A4 4 0 0 1 12 7.6 4 4 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'],
  bolt: ['general', 'power energy fast', '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>'],
  bell: ['general', 'alert notify reminder', '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>'],
  flag: ['general', 'mark goal', '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'],
  pin: ['general', 'location place marker', '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.5"/>'],
  tag: ['general', 'label price', '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8" cy="8" r="1.5"/>'],
  sparkle: ['general', 'magic ai shine new', '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>'],
  circle: ['general', 'dot round', '<circle cx="12" cy="12" r="7.5"/>'],
  square: ['general', 'box block', '<rect x="4.5" y="4.5" width="15" height="15" rx="3"/>'],
  triangle: ['general', 'shape play', '<path d="M12 4.5L20 19H4z"/>'],
  diamond: ['general', 'gem shape', '<path d="M12 3l8 9-8 9-8-9z"/>'],
  hash: ['general', 'number tag', '<path d="M9 4L7 20M17 4l-2 16M4.5 9h16M3.5 15h16"/>'],
  plus: ['general', 'add new', '<path d="M12 5v14M5 12h14"/>'],
  check: ['general', 'done tick yes', '<path d="M4.5 12.5l4.5 4.5 10.5-10.5"/>'],
  info: ['general', 'help about', '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>'],
  question: ['general', 'help faq', '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 16.8v.2"/>'],
  globe: ['general', 'world internet web', '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17"/>'],
  link: ['general', 'url chain connect', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
  // Productivity
  notes: ['productivity', 'note write text document', '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M9 11h6M9 14.5h6M9 18h3.5"/>'],
  check2: ['productivity', 'tasks todo list checklist', '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12.5l2.5 2.5L16 9.5"/>'],
  calendar: ['productivity', 'date schedule event', '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'],
  clock: ['productivity', 'time hour watch timer', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'],
  timer: ['productivity', 'focus pomodoro stopwatch', '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M9.5 3.5h5M18 6l1.5-1.5"/>'],
  hourglass: ['productivity', 'wait time loading', '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 4 8 5 8 8.5S8 16.5 8 20.5"/>'],
  target: ['productivity', 'goal focus aim', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>'],
  chart: ['productivity', 'analytics graph stats bars', '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>'],
  trend: ['productivity', 'growth up increase', '<path d="M3.5 17l6-6 4 4 7-7M15 8h5.5V13.5"/>'],
  inbox: ['productivity', 'mail email tray', '<path d="M3.5 13l2.5-7.5h12L20.5 13v5.5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18.5z"/><path d="M3.5 13h4.5l1 2.5h6l1-2.5h4.5"/>'],
  mail: ['productivity', 'email envelope message', '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>'],
  message: ['productivity', 'chat talk comment', '<path d="M4.5 6.5a2.5 2.5 0 0 1 2.5-2.5h10a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17H7a2.5 2.5 0 0 1-2.5-2.5z"/>'],
  bookmark: ['productivity', 'save mark favourite', '<path d="M6.5 4h11v16.5L12 16.5 6.5 20.5z"/>'],
  folder: ['productivity', 'files directory', '<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
  archive: ['productivity', 'box storage save', '<rect x="3.5" y="4" width="17" height="4.5" rx="1.2"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M10 12.5h4"/>'],
  // Work
  briefcase: ['work', 'job office work bag', '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17"/>'],
  laptop: ['work', 'computer code develop', '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 18.5h19"/>'],
  monitor: ['work', 'screen display desktop', '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M9 20h6M12 16.5V20"/>'],
  code: ['work', 'develop programming brackets', '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'],
  terminal: ['work', 'command prompt shell', '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7 9.5l3 2.5-3 2.5M12.5 15h4"/>'],
  database: ['work', 'data storage server', '<ellipse cx="12" cy="6" rx="7.5" ry="2.5"/><path d="M4.5 6v12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V6M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"/>'],
  cloud: ['work', 'cloud upload sync online', '<path d="M7 18.5h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18.5z"/>'],
  presentation: ['work', 'slides meeting board', '<rect x="3" y="4.5" width="18" height="11.5" rx="2"/><path d="M12 16v4M8 20.5h8M7 10l3-2.5 2.5 2 3.5-3"/>'],
  users: ['work', 'team people group', '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 2.5 4.5"/>'],
  shield: ['work', 'security safe protect', '<path d="M12 3.5l7.5 3v5.5c0 4.5-3.2 7.8-7.5 8.5-4.3-.7-7.5-4-7.5-8.5V6.5z"/>'],
  key: ['work', 'password login access', '<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H21M17.5 12v3M20.5 12v2"/>'],
  // Entertainment
  film: ['entertainment', 'movie video cinema', '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9.5h18M3 14.5h18M7 5v14M17 5v14"/>'],
  tv: ['entertainment', 'television streaming show', '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M9 21h6M8 3l4 3 4-3"/>'],
  ticket: ['entertainment', 'event cinema pass', '<path d="M3.5 8a2 2 0 0 0 0 4v4h17v-4a2 2 0 0 0 0-4v-4h-17z"/><path d="M14.5 4v16" stroke-dasharray="2 2.5"/>'],
  gamepad: ['entertainment', 'game games controller play', '<path d="M7 9h10a4 4 0 0 1 3.9 4.9l-.6 3.1a2 2 0 0 1-3.6.8L14.5 15h-5l-2.2 2.8a2 2 0 0 1-3.6-.8l-.6-3.1A4 4 0 0 1 7 9z"/><path d="M8 12v2M7 13h2"/>'],
  dice: ['entertainment', 'random game chance', '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="12" cy="12" r="1"/>'],
  puzzle: ['entertainment', 'game piece fun', '<path d="M9 4.5h2.5a2 2 0 1 1 4 0H18v4a2 2 0 1 1 0 4v4H13.5a2 2 0 1 0-4 0H5v-4a2 2 0 1 0 0-4z"/>'],
  trophy: ['entertainment', 'award win champion', '<path d="M8 4.5h8v5a4 4 0 0 1-8 0zM8 6.5H5v1a3 3 0 0 0 3 3M16 6.5h3v1a3 3 0 0 1-3 3M12 13.5v3M8.5 20h7M9.5 16.5h5"/>'],
  // Media
  music: ['media', 'song audio note sound', '<path d="M9 18V5.5l10-2v12.5"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>'],
  headphones: ['media', 'listen audio podcast', '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="6" rx="1.5"/>'],
  play: ['media', 'video start button', '<circle cx="12" cy="12" r="8.5"/><path d="M10 9l5 3-5 3z"/>'],
  camera: ['media', 'photo picture snapshot', '<path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18.5v-9A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13" r="3.5"/>'],
  image: ['media', 'picture photo gallery', '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.5"/><path d="M4 17l4.5-4 3 2.5 2.5-2 5.5 4.5"/>'],
  mic: ['media', 'microphone record voice', '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'],
  radio: ['media', 'broadcast signal wireless', '<circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.5 4.5a10.6 10.6 0 0 0 0 15M19.5 4.5a10.6 10.6 0 0 1 0 15"/>'],
  book: ['media', 'read reading novel library', '<path d="M5 4.5h10.5a2.5 2.5 0 0 1 2.5 2.5V19.5H7.5A2.5 2.5 0 0 1 5 17zM5 17a2.5 2.5 0 0 1 2.5-2.5H18"/>'],
  // System
  settings: ['system', 'gear preferences config', '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z"/>'],
  wifi: ['system', 'network internet connection signal', '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a5 5 0 0 1 6.4 0"/><circle cx="12" cy="19.2" r="0.9"/>'],
  battery: ['system', 'power charge energy level', '<rect x="3" y="7.5" width="16" height="9" rx="2"/><path d="M21 10.5v3M6.5 10.5v3M10 10.5v3"/>'],
  cpu: ['system', 'processor chip hardware', '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/>'],
  power: ['system', 'shutdown on off', '<path d="M12 3v8.5"/><path d="M6.5 6.8a8 8 0 1 0 11 0"/>'],
  refresh: ['system', 'reload sync update', '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/>'],
  download: ['system', 'save get install', '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15"/>'],
  upload: ['system', 'send publish', '<path d="M12 19V8M7.5 12.5L12 8l4.5 4.5M4.5 4.5h15"/>'],
  lock: ['system', 'private secure closed', '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'],
  // Tools
  wrench: ['tools', 'fix repair settings', '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19l-3-3 7.5-7.5a4 4 0 0 1-2-2zM5 5l3 3"/>'],
  hammer: ['tools', 'build make construct', '<path d="M14 6.5l3.5 3.5M4.5 19.5l8-8M11.5 4.5l8 8-3 3-8-8z"/>'],
  scissors: ['tools', 'cut crop trim', '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.5 8.5L20 19M8.5 15.5L20 5"/>'],
  pen: ['tools', 'edit write draw pencil', '<path d="M4 20l4-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M13.5 7.5l3 3"/>'],
  ruler: ['tools', 'measure size layout', '<path d="M3.5 16.5l13-13 7 7-13 13z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'],
  magnet: ['tools', 'attract pull', '<path d="M6 4.5v7.5a6 6 0 0 0 12 0V4.5h-3.5v7.5a2.5 2.5 0 0 1-5 0V4.5z"/>'],
  search: ['tools', 'find look magnifier', '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20.5 20.5"/>'],
  filter: ['tools', 'sort funnel', '<path d="M3.5 5h17l-6.5 8v6l-4 2v-8z"/>'],
  compass: ['tools', 'direction navigate explore', '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'],
  map: ['tools', 'route navigation places', '<path d="M3.5 6.5l5.5-2.5 6 2.5 5.5-2.5v13.5L15 19.5l-6-2.5-5.5 2.5zM9 4v13.5M15 6.5v13"/>'],
  // Lifestyle
  home: ['lifestyle', 'house main', '<path d="M4 10.5L12 4l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>'],
  coffee: ['lifestyle', 'cup drink break', '<path d="M5 9h11v5.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-.7.9-.7 1.9 0 2.8M12 3.5c-.7.9-.7 1.9 0 2.8"/>'],
  leaf: ['lifestyle', 'nature plant eco green', '<path d="M5 19c0-8 5-13.5 14-14-.5 9-6 14-14 14zM5 19l7-7"/>'],
  sun: ['lifestyle', 'day weather bright morning', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'],
  moon: ['lifestyle', 'night sleep dark', '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'],
  cloudsun: ['lifestyle', 'weather rain forecast', '<path d="M7 18.5h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18.5z"/>'],
  shopping: ['lifestyle', 'cart buy store', '<path d="M3.5 4.5h2.5l2.2 10.5h10.3l2-7.5H7"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>'],
  gift: ['lifestyle', 'present birthday', '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18v-2.5H3zM12 6.5V20M12 6.5c-1-3-4.5-3.5-4.5-1.2S10 6.5 12 6.5zM12 6.5c1-3 4.5-3.5 4.5-1.2S14 6.5 12 6.5z"/>'],
  plane: ['lifestyle', 'travel flight trip', '<path d="M3.5 13.5l17-7-4.5 13-3.5-5.5-5.5-.5z"/>'],
  car: ['lifestyle', 'drive transport travel', '<path d="M5 15.5V12l2-4.5h10L19 12v3.5M3.5 15.5h17v3h-17zM7 18.5v1M17 18.5v1"/><circle cx="7.5" cy="15" r="0.5"/><circle cx="16.5" cy="15" r="0.5"/>'],
  health: ['lifestyle', 'heart pulse fitness workout', '<path d="M3.5 12h4l2-4.5 3.5 9 2-4.5h5.5"/>'],
  food: ['lifestyle', 'eat meal restaurant fork', '<path d="M7 3.5v7a2 2 0 0 0 4 0v-7M9 3.5v17M16.5 3.5c-1.5 1.5-2 4-2 7h2v7"/>'],
  bike: ['lifestyle', 'cycle sport ride', '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l2 7h-6M14.5 6.5h2.5"/>'],
};

// Keys saved by the earlier six-icon picker. They keep working, so existing choices don't change.
const LEGACY = { game: 'gamepad' };
const resolve = (key) => (ICONS[key] ? key : LEGACY[key] && ICONS[LEGACY[key]] ? LEGACY[key] : null);

export const iconKeys = () => Object.keys(ICONS);
/** Inline SVG for an icon key, or '' if the key is unknown (so old or missing keys fall back safely). */
export function iconSvg(key) {
  const k = resolve(key);
  return k ? S(ICONS[k][2]) : '';
}
export const iconCategory = (key) => ICONS[resolve(key)]?.[0] || 'general';
export const iconSearchText = (key) => `${key} ${ICONS[key]?.[1] || ''} ${iconCategory(key)}`.toLowerCase();

/**
 * A picker panel: search, category chips, and every icon in its category (or all when searching).
 * `onPick(key)` is called with the chosen key. `selected` is the currently chosen key, if any.
 */
export function iconGridPanel({ onPick, selected = null }) {
  const wrap = document.createElement('div');
  wrap.className = 'icon-panel';
  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'icon-search';
  search.placeholder = 'Search icons';
  search.setAttribute('aria-label', 'Search icons');
  const chips = document.createElement('div');
  chips.className = 'icon-chips';
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Icon categories');
  const grid = document.createElement('div');
  grid.className = 'mode-icon-grid';
  let cat = 'all';
  const paint = () => {
    const q = search.value.trim().toLowerCase();
    grid.textContent = '';
    for (const key of iconKeys()) {
      if (cat !== 'all' && iconCategory(key) !== cat) continue;
      if (q && !iconSearchText(key).includes(q)) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = iconSvg(key);
      b.title = key;
      b.setAttribute('aria-label', key);
      if (selected === key) b.setAttribute('aria-pressed', 'true');
      b.addEventListener('click', () => onPick(key));
      grid.append(b);
    }
    if (!grid.children.length) grid.insertAdjacentHTML('beforeend', '<span class="icon-none">No icons match</span>');
  };
  const all = [['all', 'All'], ...ICON_CATEGORIES];
  for (const [id, label] of all) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(id === cat));
    b.addEventListener('click', () => {
      cat = id;
      chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      paint();
    });
    chips.append(b);
  }
  grid.addEventListener('keydown', (e) => {
    const btns = [...grid.querySelectorAll('button')];
    const i = btns.indexOf(document.activeElement);
    if (i < 0) return;
    let next = -1;
    if (e.key === 'ArrowRight') next = Math.min(btns.length - 1, i + 1);
    else if (e.key === 'ArrowLeft') next = Math.max(0, i - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = btns.length - 1;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length);
      next = e.key === 'ArrowDown' ? Math.min(btns.length - 1, i + cols) : Math.max(0, i - cols);
    }
    if (next >= 0 && next !== i) { e.preventDefault(); btns[next].focus(); }
  });
  search.addEventListener('input', paint);
  wrap.append(search, chips, grid);
  paint();
  return wrap;
}

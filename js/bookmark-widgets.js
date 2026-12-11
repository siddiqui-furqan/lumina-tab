// Two widgets built on the browser's own bookmarks and tab groups. Nothing leaves the browser.
//
//  Bookmark folders  the folders on the Bookmarks bar. Click one to see its links, or open it as
//                    a tab group in one click.
//  Tab groups        the tab groups open now (with their tabs; the one you're on is lit) and your
//                    bookmark folders that aren't open yet. Click to open or switch to a group.
//
// The widget never closes groups or edits bookmarks. Close a group from Chrome (right-click the
// group, then Close), and manage folders in Chrome's bookmark manager.
//
// Permissions: bookmarks, tabs, tabGroups. Storage holds only a cache of the folder list.

const GROUP_COLORS = {
  grey: '#9aa0aa', blue: '#5b8cff', red: '#ff6b6b', yellow: '#f2c14e', green: '#4fc78f',
  pink: '#ff7fbf', purple: '#a783ff', cyan: '#3fcbe3', orange: '#ff9d4d',
};
const COLOR_ORDER = Object.keys(GROUP_COLORS);
const CACHE_KEY = 'bm:folders';
const MAX_TABS = 5;  // tab rows on an open card before "+N more"
const MAX_ICONS = 5; // favicons in a strip

const DEFAULTS = { layout: 'grid', cols: 'auto', icons: 'md', style: 'glass', showIcons: true, showCount: true, showClosed: true, sort: 'bar' };
const LAYOUTS = [['bar', 'Bar'], ['grid', 'Grid'], ['list', 'List'], ['tiles', 'Tiles'], ['compact', 'Compact']];
const SORTS = [['bar', 'Bar order'], ['az', 'A to Z'], ['za', 'Z to A']];
const COLUMNS = [['auto', 'Auto'], ['2', '2'], ['3', '3'], ['4', '4']];
const ICON_SIZES = [['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large']];
const STYLES = [['glass', 'Glass'], ['solid', 'Solid'], ['outline', 'Outline']];

const live = new Map();     // widget body -> draw()
const byWidget = new Map(); // widget id -> { draw, save }
let listening = false;
let styled = false;

const hasApi = () => !!(globalThis.chrome?.bookmarks && chrome.tabGroups && chrome.tabs && chrome.storage?.local);
const favicon = (url) => chrome.runtime.getURL('/_favicon/?pageUrl=' + encodeURIComponent(url) + '&size=32');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const opt = (w, k) => (w.data[k] ?? DEFAULTS[k]);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function favImg(url) {
  const i = document.createElement('img');
  i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = favicon(url);
  return i;
}
const X_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';

/* ---------- styles ---------- */

function injectStyles() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
    .bx-body { height: 100%; overflow: auto; scrollbar-width: none; position: relative; container-type: inline-size; }
    .bx-body::-webkit-scrollbar { display: none; }

    /* frame and sizes */
    .bx { height: 100%; --fg: var(--text, #f4f4f6); --mu: var(--muted, rgba(244,244,246,.6)); --line: var(--stroke, rgba(255,255,255,.12));
      --c: #5b8cff; --ic: 22px; --gap: 10px; --r: 14px; color: var(--fg); font-size: 13px; line-height: 1.3; }
    .bx.bx-i-sm { --ic: 16px; } .bx.bx-i-lg { --ic: 30px; }
    .bx-root { height: 100%; }

    /* grids per layout */
    .bx-grid { display: grid; gap: var(--gap); align-content: start; }
    .bx.bx-c-auto .bx-grid { grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); }
    .bx.bx-c-2 .bx-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .bx.bx-c-3 .bx-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .bx.bx-c-4 .bx-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .bx.bx-l-tiles.bx-c-auto .bx-grid { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); }
    .bx.bx-l-list .bx-grid { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .bx.bx-l-compact .bx-grid { display: flex; flex-wrap: wrap; align-content: flex-start; gap: 6px; }
    .bx.bx-l-bar .bx-grid { display: flex; flex-wrap: nowrap; align-items: stretch; gap: 8px; height: 100%; overflow-x: auto; overflow-y: hidden;
      scrollbar-width: none; overscroll-behavior-x: contain; padding: 2px 0; }
    .bx.bx-l-bar .bx-grid::-webkit-scrollbar { display: none; }

    /* card: one base, styled by the card style setting */
    .bx-card { position: relative; display: flex; flex-direction: column; gap: 9px; min-width: 0; padding: 12px 14px;
      border-radius: var(--r); border: 1px solid var(--line); cursor: pointer; outline: none; overflow: hidden;
      transition: background .2s ease, border-color .2s ease, box-shadow .2s ease, transform .2s ease, opacity .2s ease; }
    .bx-card::before { content: ""; position: absolute; left: 0; top: 12px; bottom: 12px; width: 3px; border-radius: 0 3px 3px 0;
      background: var(--c); opacity: 0; transition: opacity .2s ease; }
    .bx-card.is-open::before, .bx-card.is-active::before { opacity: 1; }
    .bx-card:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--c) 42%, var(--line)); }
    .bx-card:focus-visible { box-shadow: 0 0 0 2px var(--c); }
    .bx.bx-s-glass .bx-card { background: rgba(255,255,255,.065); -webkit-backdrop-filter: blur(12px) saturate(1.15); backdrop-filter: blur(12px) saturate(1.15); }
    .bx.bx-s-glass .bx-card:hover { background: rgba(255,255,255,.1); }
    .bx.bx-s-solid .bx-card { background: rgba(20,23,33,.9); }
    .bx.bx-s-solid .bx-card:hover { background: rgba(28,32,46,.95); }
    .bx.bx-s-outline .bx-card { background: transparent; }
    .bx.bx-s-outline .bx-card:hover { background: rgba(255,255,255,.035); }
    .bx-card.is-active { background: color-mix(in srgb, var(--c) 16%, rgba(255,255,255,.04)); border-color: color-mix(in srgb, var(--c) 65%, transparent);
      box-shadow: 0 10px 26px -16px var(--c); }
    .bx-card.is-closed { opacity: .66; }
    .bx-card.is-closed:hover { opacity: 1; }

    /* head: dot, name, state, count */
    .bx-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .bx-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--c); flex: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 20%, transparent); }
    .bx-card.is-closed .bx-dot { background: transparent; box-shadow: inset 0 0 0 1.5px var(--c); }
    .bx-name { flex: 1; min-width: 0; font-weight: 600; font-size: 14px; letter-spacing: -.005em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bx-badge { flex: none; font-size: 10.5px; font-weight: 650; letter-spacing: .01em; padding: 2px 7px; border-radius: 999px;
      background: color-mix(in srgb, var(--c) 22%, transparent); color: var(--fg); }
    .bx-card.is-active .bx-badge { background: var(--c); color: #111; }
    .bx-count { flex: none; font-size: 12px; color: var(--mu); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .bx.bx-nocount .bx-count { display: none; }

    /* icons and count row */
    .bx-meta { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .bx-meta .bx-count { margin-left: auto; }
    .bx-icons { display: flex; align-items: center; min-height: var(--ic); }
    .bx-icons img { width: var(--ic); height: var(--ic); flex: none; border-radius: calc(var(--ic) * .3); background: rgba(255,255,255,.08);
      box-shadow: 0 0 0 2px rgba(16,18,26,.85); margin-left: -6px; }
    .bx-icons img:first-child { margin-left: 0; }
    .bx-icons .bx-more { margin-left: 8px; font-size: 11.5px; color: var(--mu); }

    /* tabs of an open group */
    .bx-tabs { display: flex; flex-direction: column; gap: 2px; margin: 0 -6px -4px; }
    .bx-row { display: flex; align-items: center; gap: 9px; padding: 6px 8px; border: 0; border-radius: 9px; background: transparent;
      color: var(--fg); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; min-width: 0; }
    .bx-row:hover { background: rgba(255,255,255,.08); }
    .bx-row:focus-visible { outline: 2px solid var(--c); outline-offset: -2px; }
    .bx-row.is-current { background: color-mix(in srgb, var(--c) 26%, transparent); font-weight: 600; }
    .bx-row img { width: 16px; height: 16px; border-radius: 4px; flex: none; }
    .bx-row span { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bx-more-row { padding: 4px 8px; font-size: 11.5px; color: var(--mu); }

    /* Grid: the default. Folder cards in the Bookmark folders widget get a folder tab. */
    .bx.bx-f .bx-card { overflow: visible; margin-top: 10px; border-radius: 6px var(--r) var(--r) var(--r); }
    .bx.bx-f .bx-card::after { content: ""; position: absolute; left: -1px; top: -10px; width: 40%; height: 11px; border: 1px solid var(--line);
      border-bottom: 0; border-radius: 8px 8px 0 0; background: inherit; }
    .bx.bx-f .bx-card.is-active::after { background: color-mix(in srgb, var(--c) 16%, rgba(255,255,255,.04)); }

    /* List: one row per item */
    .bx.bx-l-list .bx-card { flex-direction: row; align-items: center; gap: 12px; padding: 10px 14px; }
    .bx.bx-l-list .bx-head { flex: 1; }
    .bx.bx-l-list .bx-meta { flex: none; }
    .bx.bx-l-list .bx-tabs { display: none; }
    .bx.bx-f.bx-l-list .bx-card { margin-top: 0; border-radius: var(--r); }
    .bx.bx-f.bx-l-list .bx-card::after { display: none; }

    /* Tiles: square, icons on top, name underneath */
    .bx.bx-l-tiles .bx-card { aspect-ratio: 1 / 1; align-items: center; justify-content: center; text-align: center; gap: 9px; padding: 12px 10px; }
    .bx.bx-l-tiles .bx-head { flex-direction: column; gap: 3px; width: 100%; }
    .bx.bx-l-tiles .bx-dot, .bx.bx-l-tiles .bx-badge { display: none; }
    .bx.bx-l-tiles .bx-name { flex: none; width: 100%; font-size: 13px; text-align: center; }
    .bx.bx-l-tiles .bx-meta { flex-direction: column; gap: 6px; width: 100%; }
    .bx.bx-l-tiles .bx-meta .bx-count { margin-left: 0; font-size: 11px; }
    .bx.bx-l-tiles .bx-icons { display: grid; grid-template-columns: repeat(2, var(--ic)); gap: 6px; justify-content: center; }
    .bx.bx-l-tiles .bx-icons img { margin: 0; box-shadow: none; }
    .bx.bx-l-tiles .bx-icons img:nth-child(n+5), .bx.bx-l-tiles .bx-icons .bx-more { display: none; }
    .bx.bx-l-tiles .bx-tabs { display: none; }
    .bx.bx-f.bx-l-tiles .bx-card { margin-top: 0; border-radius: var(--r); }
    .bx.bx-f.bx-l-tiles .bx-card::after { display: none; }

    /* Compact: pills that wrap */
    .bx.bx-l-compact .bx-card { flex-direction: row; align-items: center; gap: 8px; padding: 6px 13px 6px 11px; border-radius: 999px; }
    .bx.bx-l-compact .bx-card::before { display: none; }
    .bx.bx-l-compact .bx-head { gap: 7px; }
    .bx.bx-l-compact .bx-name { flex: none; max-width: 220px; font-size: 13px; }
    .bx.bx-l-compact .bx-meta { display: contents; }
    .bx.bx-l-compact .bx-badge, .bx.bx-l-compact .bx-icons, .bx.bx-l-compact .bx-tabs { display: none; }
    .bx.bx-l-compact .bx-count { font-size: 11.5px; margin-left: 0; }
    .bx.bx-f.bx-l-compact .bx-card { margin-top: 0; }
    .bx.bx-f.bx-l-compact .bx-card::after { display: none; }

    /* Bar: one slim row across the screen, scrolled sideways */
    .bx.bx-l-bar .bx-card { flex: 0 0 auto; width: 212px; height: 100%; padding: 9px 13px; border-radius: 12px; display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: auto auto; align-content: center; align-items: center;
      column-gap: 7px; row-gap: 6px; }
    .bx.bx-l-bar .bx-head { display: contents; }
    .bx.bx-l-bar .bx-dot { grid-column: 1; grid-row: 1; }
    .bx.bx-l-bar .bx-name { grid-column: 2; grid-row: 1; font-size: 13.5px; }
    .bx.bx-l-bar .bx-badge { grid-column: 3; grid-row: 1; }
    .bx.bx-l-bar .bx-meta { display: contents; }
    .bx.bx-l-bar .bx-icons { grid-column: 1 / 3; grid-row: 2; min-width: 0; overflow: hidden; }
    .bx.bx-l-bar .bx-icons img { width: calc(var(--ic) * .85); height: calc(var(--ic) * .85); }
    .bx.bx-l-bar .bx-count { grid-column: 3; grid-row: 2; justify-self: end; font-size: 11.5px; margin-left: 0; }
    .bx.bx-l-bar .bx-tabs { display: none; }
    .bx.bx-f.bx-l-bar .bx-card { margin-top: 0; overflow: hidden; }
    .bx.bx-f.bx-l-bar .bx-card::after { display: none; }

    /* a narrow grid card drops its state badge so the name keeps room */
    .bx.bx-l-grid .bx-card { container-type: inline-size; }
    @container (max-width: 200px) { .bx.bx-l-grid .bx-badge { display: none; } }

    /* buttons */
    .bx-btn { border: 0; border-radius: 999px; padding: 7px 14px; font: inherit; font-size: 12.5px; font-weight: 650; white-space: nowrap;
      background: var(--fg); color: #111; cursor: pointer; transition: transform .15s ease, filter .15s ease; }
    .bx-btn:hover { filter: brightness(1.06); }
    .bx-btn:active { transform: scale(.97); }
    .bx-btn:focus-visible, .bx-x:focus-visible { outline: 2px solid var(--c); outline-offset: 2px; }
    .bx-x { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border: 0; border-radius: 50%; background: transparent;
      color: var(--mu); cursor: pointer; transition: background .15s ease, color .15s ease; }
    .bx-x:hover { background: rgba(255,255,255,.12); color: var(--fg); }

    /* the folder popover: lists the links, laid out for any widget width */
    .bx-pop { position: absolute; inset: 8px; z-index: 20; display: flex; flex-direction: column; gap: 10px; padding: 14px; outline: none;
      border-radius: 16px; background: rgba(14,16,24,.96); border: 1px solid var(--line); box-shadow: 0 24px 60px -24px rgba(0,0,0,.75);
      -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); animation: bx-in .2s ease both; }
    @keyframes bx-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    .bx-pop-head { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
    .bx-pop-titles { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .bx-pop-titles b { display: block; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bx-pop-titles small { font-size: 12px; color: var(--mu); }
    .bx-pop-actions .bx-btn { width: 100%; padding: 9px 14px; }
    .bx-links { list-style: none; margin: 0 -6px 0 0; padding: 0 6px 0 0; flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; }
    .bx-links a { display: flex; align-items: center; gap: 9px; padding: 6px 8px; border-radius: 9px; color: inherit; text-decoration: none; min-width: 0; }
    .bx-links a:hover { background: rgba(255,255,255,.08); }
    .bx-links a span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bx-links img { width: 16px; height: 16px; border-radius: 4px; flex: none; }
    .bx-sub { padding: 10px 8px 4px; font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: var(--mu); }
    @container (max-width: 260px) {
      .bx-pop { inset: 6px; padding: 11px; }
      .bx-pop-titles b { font-size: 13px; }
    }

    /* Lumina-managed saved groups: dashed outline and their own actions, so they never look native */
    .bx-card.is-saved { border-style: dashed; border-color: color-mix(in srgb, var(--c) 55%, var(--line)); background: rgba(255,255,255,.03); cursor: default; }
    .bx-card.is-saved:hover { transform: none; }
    .bx-card.is-saved::before { opacity: .5; }
    .bx-badge-saved { background: transparent; color: var(--mu); box-shadow: inset 0 0 0 1px var(--line); }
    .bx-save-actions { display: flex; align-items: center; gap: 8px; margin-top: auto; }
    .bx-save-actions .bx-btn { padding: 5px 12px; font-size: 12px; }
    .bx-link { border: 0; background: none; padding: 4px 2px; font: inherit; font-size: 12px; color: var(--mu); cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .bx-link:hover { color: var(--fg); }

    /* empty and unavailable */
    .bx-empty { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
      padding: 16px; text-align: center; color: var(--mu); font-size: 13px; line-height: 1.5; }
    .bx-empty b { color: var(--fg); font-size: 14px; font-weight: 600; }
  `;
  document.head.append(s);
}

/* ---------- data ---------- */

function toFolder(node) {
  const links = node.children.filter((c) => c.url).map((c) => ({ id: c.id, title: c.title || c.url, url: c.url }));
  const subs = node.children.filter((c) => c.children).map(toFolder);
  return { id: node.id, title: node.title || 'Untitled', links, subs, total: links.length + subs.reduce((n, s) => n + s.total, 0) };
}

async function bookmarkFolders() {
  const tree = await chrome.bookmarks.getTree();
  const root = tree[0];
  const bar = root.children.find((c) => c.id === '1' || /bookmarks bar/i.test(c.title)) || root.children[0];
  return (bar?.children || []).filter((c) => c.children).map(toFolder);
}

const flatLinks = (f) => [...f.links, ...f.subs.flatMap(flatLinks)];

async function openGroups() {
  // Every group in every normal window the extension can see (collapsed and inactive ones included).
  // Tabs are read with the same call, so each group lists its own tabs and counts are exact.
  const [groups, tabs, current] = await Promise.all([
    chrome.tabGroups.query({}),
    chrome.tabs.query({}),
    chrome.windows.getCurrent().catch(() => ({ id: -1 })),
  ]);
  return groups.map((g) => {
    const members = tabs.filter((t) => t.groupId === g.id);
    return {
      id: g.id,
      title: g.title || 'Untitled group',
      colour: GROUP_COLORS[g.color] || GROUP_COLORS.grey,
      colourName: g.color,
      windowId: g.windowId,
      here: g.windowId === current.id,
      active: members.some((t) => t.active),
      tabs: members.map((t) => ({ id: t.id, windowId: t.windowId, title: t.title || t.url || 'Tab', url: t.url || '', active: t.active })),
    };
  }).sort((a, b) => (b.here - a.here) || (b.active - a.active));
}

/** A bookmark folder as an item. Matched to an open group by name when one exists. */
function folderItem(f, i, group) {
  const colourName = COLOR_ORDER[i % COLOR_ORDER.length];
  return {
    key: f.id, title: f.title, folder: f, links: flatLinks(f), total: f.total,
    colour: group ? group.colour : GROUP_COLORS[colourName],
    colourName: group ? group.colourName : colourName,
    state: group ? (group.active ? 'active' : 'open') : 'closed',
    tabs: group ? group.tabs : [],
  };
}
const groupItem = (g) => ({
  key: 'g' + g.id, title: g.title, colour: g.colour, colourName: g.colourName, tabs: g.tabs,
  state: g.active ? 'active' : 'open', total: g.tabs.length, links: [],
});

async function folderItems() {
  const [folders, groups] = await Promise.all([bookmarkFolders(), openGroups()]);
  return folders.map((f, i) => folderItem(f, i, groups.find((g) => g.title === f.title)));
}

/** Real Chrome tab groups only (chrome.tabGroups + chrome.tabs). Bookmark folders are never read here. */
async function tabGroupItems(showClosed, sort = 'bar') {
  const items = (await openGroups()).map(groupItem);
  if (sort === 'az' || sort === 'za') {
    const dir = sort === 'az' ? 1 : -1;
    return items.sort((a, b) => dir * a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }));
  }
  const rank = { active: 0, open: 1, closed: 2 };
  return items.sort((a, b) => rank[a.state] - rank[b.state]); // stable: bar order within each rank
}

/* ---------- Lumina-managed saved groups ----------
   Chrome's extension API does not expose its own saved (closed) tab groups, and recently closed
   sessions don't carry group metadata, so Lumina keeps its own snapshots. A snapshot is made only
   when you press "Save" on an open group, and a snapshot is removed only when you press "Remove". */
const SAVED_KEY = 'tg:saved'; // [{ id, title, colourName, urls: [], savedAt }]

async function savedGroups() {
  try { return (await chrome.storage.local.get(SAVED_KEY))[SAVED_KEY] || []; } catch { return []; }
}
async function saveSnapshot(group) {
  const list = await savedGroups();
  const entry = {
    id: 'sv_' + Math.random().toString(36).slice(2, 10),
    title: group.title,
    colourName: group.colourName || 'blue',
    urls: group.tabs.map((t) => t.url).filter((u) => /^https?:/i.test(u)),
    savedAt: Date.now(),
  };
  await chrome.storage.local.set({ [SAVED_KEY]: [...list, entry] });
  return entry;
}
async function removeSnapshot(id) {
  const list = await savedGroups();
  await chrome.storage.local.set({ [SAVED_KEY]: list.filter((s) => s.id !== id) });
}
/** Restore a snapshot as a new Chrome tab group (real tabs, really grouped). */
async function restoreSnapshot(entry) {
  if (!entry.urls.length) return;
  const win = await chrome.windows.getCurrent();
  const made = [];
  for (const [i, url] of entry.urls.entries()) made.push(await chrome.tabs.create({ url, windowId: win.id, active: i === 0 }));
  const gid = await chrome.tabs.group({ tabIds: made.map((t) => t.id), createProperties: { windowId: win.id } });
  await chrome.tabGroups.update(gid, { title: entry.title, color: entry.colourName, collapsed: false });
}

/* ---------- actions (open and focus only) ---------- */

async function focusTab(t) {
  await chrome.windows.update(t.windowId, { focused: true });
  await chrome.tabs.update(t.id, { active: true });
}

async function focusGroup(item) {
  const first = item.tabs.find((t) => t.active) || item.tabs[0];
  if (first) await focusTab(first);
}

async function openAsGroup(item) {
  const links = item.links || [];
  if (!links.length) return;
  const groups = await chrome.tabGroups.query({});
  const existing = groups.find((g) => g.title === item.title);
  if (existing) {
    const first = (await chrome.tabs.query({ groupId: existing.id }))[0];
    if (first) await focusTab(first);
    return;
  }
  const win = await chrome.windows.getCurrent();
  const made = [];
  for (const [i, l] of links.entries()) made.push(await chrome.tabs.create({ url: l.url, windowId: win.id, active: i === 0 }));
  const gid = await chrome.tabs.group({ tabIds: made.map((t) => t.id), createProperties: { windowId: win.id } });
  await chrome.tabGroups.update(gid, { title: item.title, color: item.colourName || 'blue', collapsed: false });
}

/* ---------- rendering ---------- */

function frameClasses(w, folderMode) {
  return ['bx', `bx-l-${opt(w, 'layout')}`, `bx-c-${opt(w, 'cols')}`, `bx-i-${opt(w, 'icons')}`, `bx-s-${opt(w, 'style')}`,
    opt(w, 'showCount') ? '' : 'bx-nocount', folderMode ? 'bx-f' : ''].filter(Boolean).join(' ');
}

function countText(item) {
  if (item.state === 'closed') return plural(item.total, 'link');
  return plural(item.tabs.length, 'tab');
}

function iconStrip(urls) {
  const strip = el('div', 'bx-icons');
  urls.slice(0, MAX_ICONS).forEach((u) => strip.append(favImg(u)));
  if (urls.length > MAX_ICONS) strip.append(el('span', 'bx-more', '+' + (urls.length - MAX_ICONS)));
  return strip;
}

function card(item, ctx) {
  const { w, folderMode, onActivate } = ctx;
  const state = item.state;
  const isOpen = state === 'open' || state === 'active';
  // In folder mode a folder with no open group is a plain folder, not a "closed group".
  const look = folderMode && state === 'closed' ? 'folder' : state;
  const c = el('div', `bx-card is-${look}`);
  c.style.setProperty('--c', item.colour);
  c.setAttribute('role', 'button');
  c.tabIndex = 0;

  const head = el('div', 'bx-head');
  head.append(el('span', 'bx-dot'), el('span', 'bx-name', item.title));
  const badges = { active: 'Active', open: 'Open', closed: 'Closed' };
  if (badges[state] && !(folderMode && state === 'closed')) head.append(el('span', 'bx-badge', badges[state]));
  c.append(head);

  // icons and count share a row, so the name keeps the card's full width
  const meta = el('div', 'bx-meta');
  if (opt(w, 'showIcons')) {
    const urls = isOpen ? item.tabs.map((t) => t.url).filter(Boolean) : item.links.map((l) => l.url);
    if (urls.length) meta.append(iconStrip(urls));
  }
  if (opt(w, 'showCount')) meta.append(el('span', 'bx-count', countText(item)));
  if (meta.childNodes.length) c.append(meta);

  // An open group lists its tabs; the one you're on is lit. (Only the Grid and Tiles layouts show this.)
  if (isOpen && !folderMode) {
    const rows = el('div', 'bx-tabs');
    item.tabs.slice(0, MAX_TABS).forEach((t) => {
      const r = el('button', 'bx-row' + (t.active ? ' is-current' : ''));
      r.type = 'button';
      r.title = t.title;
      if (t.url) r.append(favImg(t.url));
      r.append(el('span', '', t.title));
      r.addEventListener('click', (e) => { e.stopPropagation(); focusTab(t); });
      rows.append(r);
    });
    if (item.tabs.length > MAX_TABS) rows.append(el('div', 'bx-more-row', `+${item.tabs.length - MAX_TABS} more`));
    c.append(rows);
  }

  // Lumina's own saved snapshot: a dashed outline and its own actions, never mistaken for a native group.
  if (state === 'saved') {
    c.classList.add('is-saved');
    head.querySelector('.bx-badge')?.remove();
    head.append(el('span', 'bx-badge bx-badge-saved', 'Saved'));
    const actions = el('div', 'bx-save-actions');
    const restore = el('button', 'bx-btn', 'Restore'); restore.type = 'button';
    restore.title = 'Open these tabs as a new Chrome tab group';
    restore.addEventListener('click', (e) => { e.stopPropagation(); ctx.onRestore(item); });
    const remove = el('button', 'bx-link', 'Remove'); remove.type = 'button';
    remove.title = 'Delete this saved copy (open groups are not affected)';
    remove.addEventListener('click', (e) => { e.stopPropagation(); ctx.onRemoveSaved(item); });
    actions.append(restore, remove);
    c.append(actions);
    c.removeAttribute('role'); c.tabIndex = -1;
    return c;
  }
  // An open group can be saved as a snapshot (Lumina's own copy, separate from Chrome).
  if (isOpen && !folderMode) {
    const save = el('button', 'bx-link', 'Save copy'); save.type = 'button';
    save.title = 'Keep a copy of this group’s tabs in Lumina Tab';
    save.addEventListener('click', (e) => { e.stopPropagation(); ctx.onSaveOpen(item); });
    c.append(el('div', 'bx-save-actions', '')).lastChild.append(save);
  }

  const activate = () => onActivate(item);
  c.addEventListener('click', activate);
  c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
  return c;
}

// The folder's links, over the widget so they're always in view.
function folderPopover(item, ctx) {
  const p = el('div', 'bx-pop');
  p.tabIndex = -1;
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-label', item.title);
  p.addEventListener('click', (e) => e.stopPropagation());
  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') ctx.onClose(); });

  const head = el('div', 'bx-pop-head');
  const titles = el('div', 'bx-pop-titles');
  titles.append(el('b', '', item.title), el('small', '', plural(item.total, 'link')));
  const close = el('button', 'bx-x');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.innerHTML = X_SVG;
  close.addEventListener('click', () => ctx.onClose());
  head.append(titles, close);

  const isOpen = item.state === 'open' || item.state === 'active';
  const actions = el('div', 'bx-pop-actions');
  const go = el('button', 'bx-btn', isOpen ? 'Switch to group' : 'Open as tab group');
  go.type = 'button';
  go.addEventListener('click', (e) => { e.stopPropagation(); (isOpen ? focusGroup(item) : openAsGroup(item)); ctx.onClose(); });
  actions.append(go);

  const ul = el('ul', 'bx-links');
  const walk = (f, depth) => {
    if (depth > 0) ul.append(el('li', 'bx-sub', f.title));
    for (const l of f.links) {
      const li = el('li');
      const a = document.createElement('a');
      a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.title = l.url;
      a.append(favImg(l.url), el('span', '', l.title));
      li.append(a);
      ul.append(li);
    }
    for (const s of f.subs) walk(s, depth + 1);
  };
  walk(item.folder, 0);
  p.append(head, actions, ul);
  return p;
}

function paint(root, w, items, ctx) {
  root.className = 'bx-root ' + frameClasses(w, ctx.folderMode); // keep bx-root: it sets the full height
  root.textContent = '';
  if (!items.length) {
    root.append(el('div', 'bx-empty', ''));
    root.lastChild.append(el('b', '', ctx.emptyTitle), document.createTextNode(ctx.emptyBody));
    ctx.setCount('');
    return;
  }
  const grid = el('div', 'bx-grid');
  root.append(grid);
  for (const item of items) grid.append(card(item, ctx));
  if (ctx.folderMode && ctx.openKey) {
    const open = items.find((i) => i.key === ctx.openKey);
    if (open) {
      const pop = folderPopover(open, ctx);
      root.append(pop);
      pop.focus({ preventScroll: true });
    }
  }
  ctx.setCount(ctx.countLabel(items));
}

/* ---------- settings: one set for both widgets ---------- */

function setOpt(w, key, v) {
  w.data[key] = v;
  const h = byWidget.get(w.id);
  h?.save?.();
  h?.draw?.();
}

function appearance(w, { closedToggle = false } = {}) {
  const items = [
    { label: 'Layout', choice: LAYOUTS, get: () => opt(w, 'layout'), set: (v) => setOpt(w, 'layout', v) },
    { label: 'Columns', hint: 'Grid and Tiles', choice: COLUMNS, get: () => opt(w, 'cols'), set: (v) => setOpt(w, 'cols', v) },
    { label: 'Icon size', choice: ICON_SIZES, get: () => opt(w, 'icons'), set: (v) => setOpt(w, 'icons', v) },
    { label: 'Card style', choice: STYLES, get: () => opt(w, 'style'), set: (v) => setOpt(w, 'style', v) },
    { label: 'Show icons', get: () => opt(w, 'showIcons'), set: (v) => setOpt(w, 'showIcons', v) },
    { label: 'Show counts', get: () => opt(w, 'showCount'), set: (v) => setOpt(w, 'showCount', v) },
  ];
  if (closedToggle) {
    items.push({ label: 'Sort by', choice: SORTS, get: () => opt(w, 'sort'), set: (v) => setOpt(w, 'sort', v) });
  }
  return items;
}

function unavailable(body, what) {
  body.innerHTML = `<div class="bx-empty"><b>${what}</b>Needs Lumina Tab running as a Chrome extension.</div>`;
}

/* ---------- live refresh ---------- */

function ensureListening() {
  if (listening || !hasApi()) return;
  listening = true;
  let timer = null;
  const refreshAll = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      for (const [body, fn] of live) {
        if (!body.isConnected) live.delete(body);
        else fn();
      }
    }, 80);
  };
  for (const ev of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onUpdated, chrome.tabs.onMoved,
    chrome.tabs.onActivated, chrome.tabs.onAttached, chrome.tabs.onDetached,
    chrome.tabGroups.onCreated, chrome.tabGroups.onUpdated, chrome.tabGroups.onRemoved, chrome.tabGroups.onMoved,
    chrome.bookmarks.onCreated, chrome.bookmarks.onRemoved, chrome.bookmarks.onChanged,
    chrome.bookmarks.onMoved, chrome.bookmarks.onChildrenReordered]) {
    ev?.addListener(refreshAll);
  }
}

/* ---------- the two widgets ---------- */

const ICON_FOLDER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3 7.5a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
const ICON_GROUPS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="5" width="8" height="6" rx="2"/><rect x="13" y="5" width="8" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/></svg>';

export const bookmarkWidgets = {
  bookmarkfolders: {
    name: 'Bookmark folders',
    description: 'Your Bookmarks bar folders. Open one to see its links, or open it as a tab group.',
    icon: ICON_FOLDER,
    size: '2x4',
    sizes: ['2x2', '2x4', '4x2', '4x4', 'full'],
    theme: {},
    create: () => ({}),
    settings: (w) => appearance(w),
    mount(body, w, api) {
      injectStyles();
      body.classList.add('bx-body');
      if (!hasApi()) return unavailable(body, 'Bookmark folders');
      const root = el('div', 'bx-root');
      body.append(root);
      let items = [];
      let openKey = null;
      const ctx = {
        folderMode: true, w,
        get openKey() { return openKey; },
        emptyTitle: 'No folders yet', emptyBody: 'Folders on your Bookmarks bar show up here.',
        setCount: (t) => api.setCount(t),
        countLabel: (list) => plural(list.length, 'folder'),
        onActivate: (item) => { openKey = openKey === item.key ? null : item.key; paint(root, w, items, ctx); },
        onClose: () => { openKey = null; paint(root, w, items, ctx); },
      };

      async function draw() {
        items = await folderItems();
        chrome.storage.local.set({ [CACHE_KEY]: items.map((i) => i.folder) }).catch(() => {});
        paint(root, w, items, ctx);
      }

      byWidget.set(w.id, { draw, save: api.save });
      // First paint from the cached folder list, so the widget isn't blank while bookmarks load.
      chrome.storage.local.get(CACHE_KEY).then((c) => {
        const cached = c[CACHE_KEY];
        if (cached?.length && !items.length) {
          items = cached.map((f, i) => folderItem(f, i, null));
          paint(root, w, items, ctx);
        }
      }).catch(() => {});
      live.set(body, draw);
      ensureListening();
      draw();
    },
  },

  tabgroups: {
    name: 'Tab groups',
    description: 'Your open Chrome tab groups, with their tabs. The group you are on is lit. Click a group to switch to it.',
    icon: ICON_GROUPS,
    size: '2x4',
    sizes: ['2x2', '2x4', '4x2', '4x4', 'full'],
    theme: {},
    create: () => ({}),
    settings: (w) => appearance(w, { closedToggle: true }),
    mount(body, w, api) {
      injectStyles();
      body.classList.add('bx-body');
      if (!hasApi()) return unavailable(body, 'Tab groups');
      const root = el('div', 'bx-root');
      body.append(root);
      const ctx = {
        folderMode: false, w,
        emptyTitle: 'No tab groups open', emptyBody: 'Right-click a tab in Chrome and choose Add tab to group. Open groups appear here.',
        setCount: (t) => api.setCount(t),
        countLabel: (list) => plural(list.length, 'group'),
        onActivate: (item) => (item.state === 'saved' ? null : focusGroup(item)),
        onClose: () => {},
        // Saved groups: restore as a new Chrome group, or remove the snapshot. Open groups: save a snapshot.
        onRestore: async (item) => { const s = (await savedGroups()).find((x) => x.id === item.key); if (s) await restoreSnapshot(s); },
        onRemoveSaved: async (item) => { await removeSnapshot(item.key); draw(); },
        onSaveOpen: async (item) => { await saveSnapshot(item); draw(); },
      };

      async function draw() {
        const open = await tabGroupItems(false, opt(w, 'sort'));
        // Lumina's own saved snapshots come after the open groups, always visibly marked as saved.
        const saved = (await savedGroups()).map((s) => ({
          key: s.id, title: s.title, colour: GROUP_COLORS[s.colourName] || GROUP_COLORS.blue, colourName: s.colourName,
          tabs: [], links: s.urls.map((url) => ({ url, title: url })), total: s.urls.length, state: 'saved',
        }));
        paint(root, w, [...open, ...saved], ctx);
      }

      byWidget.set(w.id, { draw, save: api.save });
      live.set(body, draw);
      ensureListening();
      draw();
    },
  },
};

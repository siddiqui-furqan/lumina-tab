// Tab groups widget: the folders on your Bookmarks bar, shown as tab groups.
//
// Click a folder that isn't open and BetterTab opens its links as a real Chrome tab group
// (same name, same colour). Click one that is open and BetterTab switches to it. The group
// holding the tab you're looking at is highlighted. Everything comes from the browser's own
// bookmarks and tab groups; nothing is sent anywhere.
//
// Needs the "bookmarks", "tabs" and "tabGroups" permissions. Only groupId, active and windowId
// are read from tabs; their addresses are never stored.

const GROUP_COLORS = {
  grey: '#9aa0aa', blue: '#5b8cff', red: '#ff6b6b', yellow: '#f2c14e', green: '#4fc78f',
  pink: '#ff7fbf', purple: '#a783ff', cyan: '#3fcbe3', orange: '#ff9d4d',
};
const COLOR_ORDER = Object.keys(GROUP_COLORS);
const MAX_PREVIEW = 4; // favicons shown per card

const live = new Map(); // widget body -> redraw function
let listening = false;
let styled = false;

const hasApi = () => !!(globalThis.chrome?.bookmarks && chrome.tabGroups && chrome.tabs);

function injectStyles() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
    .tg-body { height: 100%; overflow: auto; scrollbar-width: none; }
    .tg-body::-webkit-scrollbar { display: none; }
    .tg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; align-content: start; }
    .tg-card {
      position: relative; display: flex; flex-direction: column; gap: 10px; text-align: left;
      padding: 12px; border-radius: 16px; border: 1px solid var(--stroke, rgba(255,255,255,.14));
      background: rgba(255,255,255,.06); color: var(--text, #fff); cursor: pointer; font: inherit;
      transition: background .2s var(--ease, ease), border-color .2s var(--ease, ease), transform .2s var(--ease, ease);
      min-width: 0;
    }
    .tg-card:hover { background: rgba(255,255,255,.12); transform: translateY(-1px); }
    .tg-card.is-open { border-color: var(--tg-c); box-shadow: inset 0 0 0 1px var(--tg-c), 0 0 18px -6px var(--tg-c); }
    .tg-card.is-active { background: color-mix(in srgb, var(--tg-c) 22%, transparent); box-shadow: inset 0 0 0 2px var(--tg-c), 0 0 24px -4px var(--tg-c); }
    .tg-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .tg-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--tg-c); flex: none; }
    .tg-name { font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1; }
    .tg-state { font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 999px; flex: none;
      background: var(--tg-c); color: #111; opacity: 0; transition: opacity .2s; }
    .tg-card.is-open .tg-state { opacity: .95; }
    .tg-icons { display: flex; gap: 6px; flex-wrap: wrap; }
    .tg-icons img { width: 20px; height: 20px; border-radius: 5px; background: rgba(255,255,255,.08); }
    .tg-more { font-size: 11px; color: var(--muted, rgba(255,255,255,.6)); align-self: center; }
    .tg-meta { font-size: 12px; color: var(--muted, rgba(255,255,255,.6)); }
    .tg-close { position: absolute; top: 8px; right: 8px; border: 0; background: transparent; color: var(--muted, #ccc);
      width: 22px; height: 22px; border-radius: 50%; cursor: pointer; opacity: 0; transition: opacity .2s; font-size: 14px; line-height: 1; }
    .tg-card.is-open:hover .tg-close, .tg-close:focus-visible { opacity: 1; }
    .tg-close:hover { background: rgba(255,255,255,.14); color: var(--text, #fff); }
    .tg-hint { font-size: 13px; color: var(--muted, rgba(255,255,255,.7)); margin: 6px 2px; }
  `;
  document.head.append(s);
}

/** Bookmarks bar folders (and their links) in bar order. */
async function barFolders() {
  const tree = await chrome.bookmarks.getTree();
  const root = tree[0];
  const bar = root.children.find((c) => c.id === '1' || /bookmarks bar/i.test(c.title)) || root.children[0];
  const kids = bar?.children || [];
  return kids
    .filter((c) => c.children) // folders only
    .map((f) => ({ id: f.id, title: f.title || 'Untitled', links: f.children.filter((c) => c.url) }));
}

/** Open a folder as a real Chrome tab group, or switch to it when it's already open. */
async function openGroup(folder, colorName, groups, tabs) {
  const existing = groups.find((g) => g.title === folder.title);
  if (existing) {
    const first = tabs.find((t) => t.groupId === existing.id);
    if (first) {
      await chrome.windows.update(first.windowId, { focused: true });
      await chrome.tabs.update(first.id, { active: true });
    }
    return;
  }
  if (!folder.links.length) return;
  const win = await chrome.windows.getCurrent();
  const created = [];
  for (const [i, link] of folder.links.entries()) {
    created.push(await chrome.tabs.create({ url: link.url, windowId: win.id, active: i === 0 }));
  }
  const groupId = await chrome.tabs.group({ tabIds: created.map((t) => t.id), createProperties: { windowId: win.id } });
  await chrome.tabGroups.update(groupId, { title: folder.title, color: colorName, collapsed: false });
}

async function closeGroup(groupId) {
  const members = await chrome.tabs.query({ groupId });
  if (members.length) await chrome.tabs.remove(members.map((t) => t.id));
}

function favicon(url) {
  return chrome.runtime.getURL('/_favicon/?pageUrl=' + encodeURIComponent(url) + '&size=32');
}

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

export const bookmarkWidgets = {
  tabgroups: {
    name: 'Tab groups',
    description: 'Your Bookmarks bar folders as Chrome tab groups. Open one with a click; the group you are on is highlighted.',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="5" width="8" height="6" rx="2"/><rect x="13" y="5" width="8" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/></svg>',
    size: '2x4',
    sizes: ['2x4', '4x2', '4x4'],
    theme: {},
    create: () => ({}),
    mount(body, w, api) {
      injectStyles();
      body.classList.add('tg-body');
      if (!hasApi()) {
        body.innerHTML = '<p class="tg-hint">Tab groups work when BetterTab runs as a Chrome extension with the bookmarks and tab group permissions.</p>';
        return;
      }
      body.innerHTML = '<div class="tg-grid"></div>';
      const grid = body.querySelector('.tg-grid');

      async function draw() {
        if (!body.isConnected) return;
        const [folders, groups, tabs] = await Promise.all([
          barFolders(), chrome.tabGroups.query({}), chrome.tabs.query({}),
        ]);
        grid.textContent = '';
        let openCount = 0;

        if (!folders.length) {
          body.innerHTML = '<p class="tg-hint">No folders on your Bookmarks bar yet. Make a folder there and it shows up here.</p>';
          api.setCount('');
          return;
        }

        folders.forEach((folder, idx) => {
          const colorName = COLOR_ORDER[idx % COLOR_ORDER.length];
          const group = groups.find((g) => g.title === folder.title);
          const isOpen = !!group;
          const isActive = isOpen && tabs.some((t) => t.groupId === group.id && t.active);
          if (isOpen) openCount++;
          const c = group ? (GROUP_COLORS[group.color] || GROUP_COLORS[colorName]) : GROUP_COLORS[colorName];

          const card = document.createElement('div');
          card.className = 'tg-card' + (isOpen ? ' is-open' : '') + (isActive ? ' is-active' : '');
          card.style.setProperty('--tg-c', c);
          card.tabIndex = 0;
          card.setAttribute('role', 'button');
          card.title = isOpen ? 'Switch to this tab group' : 'Open this folder as a tab group';

          const top = document.createElement('div');
          top.className = 'tg-top';
          const dot = document.createElement('span'); dot.className = 'tg-dot';
          const name = document.createElement('span'); name.className = 'tg-name'; name.textContent = folder.title;
          const state = document.createElement('span'); state.className = 'tg-state';
          state.textContent = isActive ? 'Active' : 'Open';
          top.append(dot, name, state);

          const icons = document.createElement('div'); icons.className = 'tg-icons';
          folder.links.slice(0, MAX_PREVIEW).forEach((l) => {
            const img = document.createElement('img');
            img.alt = ''; img.loading = 'lazy'; img.src = favicon(l.url);
            icons.append(img);
          });
          if (folder.links.length > MAX_PREVIEW) {
            const more = document.createElement('span'); more.className = 'tg-more';
            more.textContent = '+' + (folder.links.length - MAX_PREVIEW);
            icons.append(more);
          }

          const meta = document.createElement('div'); meta.className = 'tg-meta';
          const tabCount = group ? tabs.filter((t) => t.groupId === group.id).length : folder.links.length;
          meta.textContent = isOpen ? `${tabCount} tab${tabCount === 1 ? '' : 's'} open` : `${folder.links.length} saved`;

          card.append(top, icons, meta);

          if (isOpen) {
            const close = document.createElement('button');
            close.type = 'button'; close.className = 'tg-close'; close.textContent = '×';
            close.title = 'Close this group\u2019s tabs';
            close.setAttribute('aria-label', `Close ${folder.title} tabs`);
            close.addEventListener('click', async (e) => {
              e.stopPropagation();
              await closeGroup(group.id);
            });
            card.append(close);
          }

          const activate = async () => {
            try { await openGroup(folder, colorName, groups, tabs); } catch (err) { console.warn('Tab group failed', err); }
          };
          card.addEventListener('click', activate);
          card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
          grid.append(card);
        });

        api.setCount(openCount ? `${openCount} open` : '');
      }

      live.set(body, draw);
      ensureListening();
      draw();
    },
  },
};

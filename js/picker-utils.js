// Shared pure helpers and category metadata model for the Add Apps & Widgets picker.
// App categories organize what an app IS and remain completely separate from Lumina modes.

export const hostOf = (u) => {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; }
};

/** Canonical categories for the Apps & Widgets picker (separate from Lumina modes). */
export const APP_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'ai', label: 'AI' },
  { id: 'social', label: 'Social' },
  { id: 'other', label: 'Other' },
];

const VALID_CAT_IDS = new Set(APP_CATEGORIES.map((c) => c.id));

/**
 * Unified app catalog with explicit multi-category metadata.
 * Apps may belong to more than one category where genuinely relevant.
 */
export const APP_CATALOG = [
  // Entertainment & Media
  { name: 'YouTube', url: 'https://www.youtube.com/', categories: ['entertainment', 'gaming'] },
  { name: 'Netflix', url: 'https://www.netflix.com/', categories: ['entertainment'] },
  { name: 'Prime Video', url: 'https://www.primevideo.com/', categories: ['entertainment'] },
  { name: 'Spotify', url: 'https://open.spotify.com/', categories: ['entertainment'] },
  { name: 'YouTube Music', url: 'https://music.youtube.com/', categories: ['entertainment'] },
  { name: 'Disney+', url: 'https://www.disneyplus.com/', categories: ['entertainment'] },
  { name: 'JioHotstar', url: 'https://www.hotstar.com/', categories: ['entertainment'] },
  { name: 'Crunchyroll', url: 'https://www.crunchyroll.com/', categories: ['entertainment'] },
  { name: 'Apple TV', url: 'https://tv.apple.com/', categories: ['entertainment'] },
  { name: 'Twitch', url: 'https://www.twitch.tv/', categories: ['gaming', 'entertainment'] },

  // Gaming
  { name: 'Steam', url: 'https://store.steampowered.com/', categories: ['gaming'] },
  { name: 'Epic Games', url: 'https://store.epicgames.com/', categories: ['gaming'] },
  { name: 'Discord', url: 'https://discord.com/app', categories: ['gaming', 'social'] },

  // AI
  { name: 'Claude', url: 'https://claude.ai/', categories: ['ai', 'productivity'] },
  { name: 'ChatGPT', url: 'https://chatgpt.com/', categories: ['ai', 'productivity'] },
  { name: 'Gemini', url: 'https://gemini.google.com/', categories: ['ai', 'productivity'] },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/', categories: ['ai', 'productivity'] },

  // Social
  { name: 'Instagram', url: 'https://www.instagram.com/', categories: ['social', 'entertainment'] },
  { name: 'WhatsApp', url: 'https://web.whatsapp.com/', categories: ['social'] },
  { name: 'X', url: 'https://x.com/', categories: ['social'] },
  { name: 'Reddit', url: 'https://www.reddit.com/', categories: ['social', 'entertainment'] },
  { name: 'Pinterest', url: 'https://www.pinterest.com/', categories: ['social', 'entertainment'] },
  { name: 'LinkedIn', url: 'https://www.linkedin.com/', categories: ['social', 'productivity'] },

  // Productivity & Workspace
  { name: 'Gmail', url: 'https://mail.google.com/', categories: ['productivity'] },
  { name: 'Calendar', url: 'https://calendar.google.com/', categories: ['productivity'] },
  { name: 'Drive', url: 'https://drive.google.com/', categories: ['productivity'] },
  { name: 'Docs', url: 'https://docs.google.com/', categories: ['productivity'] },
  { name: 'Sheets', url: 'https://sheets.google.com/', categories: ['productivity'] },
  { name: 'Google Keep', url: 'https://keep.google.com/', categories: ['productivity'] },
  { name: 'Google Meet', url: 'https://meet.google.com/', categories: ['productivity'] },
  { name: 'Notion', url: 'https://www.notion.so/', categories: ['productivity'] },
  { name: 'Slack', url: 'https://app.slack.com/', categories: ['productivity'] },
  { name: 'GitHub', url: 'https://github.com/', categories: ['productivity'] },
  { name: 'Figma', url: 'https://www.figma.com/', categories: ['productivity'] },
  { name: 'Outlook', url: 'https://outlook.office.com/', categories: ['productivity'] },
  { name: 'Teams', url: 'https://teams.microsoft.com/', categories: ['productivity'] },
  { name: 'Zoom', url: 'https://app.zoom.us/', categories: ['productivity'] },
  { name: 'Canva', url: 'https://www.canva.com/', categories: ['productivity'] },
  { name: 'Trello', url: 'https://trello.com/', categories: ['productivity'] },
  { name: 'Jira', url: 'https://www.atlassian.com/software/jira', categories: ['productivity'] },
  { name: 'Asana', url: 'https://app.asana.com/', categories: ['productivity'] },
  { name: 'Linear', url: 'https://linear.app/', categories: ['productivity'] },
  { name: 'Miro', url: 'https://miro.com/', categories: ['productivity'] },
  { name: 'Dropbox', url: 'https://www.dropbox.com/', categories: ['productivity'] },
  { name: 'Airtable', url: 'https://airtable.com/', categories: ['productivity'] },
  { name: 'ClickUp', url: 'https://app.clickup.com/', categories: ['productivity'] },
  { name: 'Microsoft 365', url: 'https://www.office.com/', categories: ['productivity'] },
  { name: 'Stack Overflow', url: 'https://stackoverflow.com/', categories: ['productivity'] },
  { name: 'Todoist', url: 'https://app.todoist.com/', categories: ['productivity'] },
];

/** True when a cached picker icon matches the current ICON_PIPELINE and TTL. */
export function isPopCacheFresh(entry, pipelineVersion, ttlMs, now = Date.now()) {
  return !!(
    entry &&
    entry.pv === pipelineVersion &&
    now - (entry.at || 0) < ttlMs &&
    (entry.icon?.kind === 'remote' || !!entry.icon?.dataUrl)
  );
}

/**
 * Pick the exact image URL to show in the picker so it always matches the dock:
 * - If the app is already on the dock with a custom or up-to-date icon, show that icon.
 * - Otherwise show the fresh cached picker icon (matching what clicking it will add to the dock).
 */
export function resolvePickerDisplaySrc({ mine, mineSrc, mineNeedsRefresh, savedFresh, saved }) {
  if (mine?.icon && (mine.icon.source === 'custom' || !mineNeedsRefresh) && mineSrc) {
    return mineSrc;
  }
  if (savedFresh && saved?.icon) {
    return saved.icon.kind === 'remote' ? saved.icon.url : saved.icon.dataUrl;
  }
  return null;
}

/** Return normalized categories for an app entry, falling back to ['other']. */
export function categoriesOfApp(entry) {
  const list = Array.isArray(entry?.categories)
    ? entry.categories.filter((c) => VALID_CAT_IDS.has(c) && c !== 'all')
    : [];
  return list.length ? list : ['other'];
}

/** Build the contextual picker heading using the dynamic active mode name. */
export function pickerHeading(modeName = '', { hasQuery = false, modesVisible = true } = {}) {
  if (hasQuery) return 'Matching apps';
  const clean = String(modeName || '').trim();
  if (modesVisible && clean) return `Adding Apps to ${clean}`;
  return 'Adding Apps';
}

/**
 * Filter app catalog entries by category and search query together.
 * - Deduplicates by host.
 * - 'all' returns every app.
 * - 'other' returns only apps without any primary category.
 * - Search matches app name or hostname.
 */
export function filterCatalogApps(catalog = APP_CATALOG, category = 'all', query = '') {
  const cat = VALID_CAT_IDS.has(category) ? category : 'all';
  const q = String(query || '').trim().toLowerCase();
  const seen = new Set();
  const out = [];
  for (const item of catalog || []) {
    if (!item || !item.name || !item.url) continue;
    const host = hostOf(item.url);
    if (host && seen.has(host)) continue;
    const cats = categoriesOfApp(item);
    if (cat !== 'all' && !cats.includes(cat)) continue;
    if (q) {
      const hay = `${item.name} ${host} ${cats.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    if (host) seen.add(host);
    out.push(item);
  }
  return out;
}

/**
 * Filter widget entries ([type, spec]) by widget display name or description.
 */
export function filterWidgetEntries(widgetTypes, query = '') {
  const q = String(query || '').trim().toLowerCase();
  const entries = Object.entries(widgetTypes || {});
  if (!q) return entries;
  return entries.filter(([, spec]) => `${spec?.name || ''} ${spec?.description || ''}`.toLowerCase().includes(q));
}

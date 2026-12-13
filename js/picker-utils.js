// Shared pure helpers for the + App/Widget picker: unified icon cache freshness,
// dock-to-picker icon consistency, and live search filtering across Chill/Work picks and widgets.

export const hostOf = (u) => {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; }
};

/** True when a cached popular-pick icon matches the current ICON_PIPELINE and TTL. */
export function isPopCacheFresh(entry, pipelineVersion, ttlMs, now = Date.now()) {
  return !!(
    entry &&
    entry.pv === pipelineVersion &&
    now - (entry.at || 0) < ttlMs &&
    (entry.icon?.kind === 'remote' || !!entry.icon?.dataUrl)
  );
}

/**
 * Pick the exact image URL to show in the + picker so it always matches the dock:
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

/**
 * Filter popular app catalog entries for the Apps tab.
 * When query is empty, returns the selected set (chill or work).
 * When query is non-empty, searches across both Chill picks and Work picks (deduplicated by host).
 */
export function filterPopularApps(popularCatalog, activeSet, query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [...(popularCatalog[activeSet] || [])];
  const seen = new Set();
  const out = [];
  for (const key of ['chill', 'work']) {
    for (const entry of popularCatalog[key] || []) {
      const [name, url] = entry;
      const host = hostOf(url);
      if (host && seen.has(host)) continue;
      if (String(name || '').toLowerCase().includes(q)) {
        if (host) seen.add(host);
        out.push(entry);
      }
    }
  }
  return out;
}

/**
 * Filter widget entries ([type, spec]) by widget display name.
 */
export function filterWidgetEntries(widgetTypes, query = '') {
  const q = String(query || '').trim().toLowerCase();
  const entries = Object.entries(widgetTypes || {});
  if (!q) return entries;
  return entries.filter(([, spec]) => String(spec?.name || '').toLowerCase().includes(q));
}

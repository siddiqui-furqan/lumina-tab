// Thin wrapper over chrome.storage.local, with a localStorage fallback so the
// page can also be previewed as a plain web page.
const local = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

export async function get(keys) {
  if (local) return chrome.storage.local.get(keys);
  const out = {};
  for (const k of [].concat(keys)) {
    const v = localStorage.getItem(k);
    if (v != null) out[k] = JSON.parse(v);
  }
  return out;
}

/** True when Chrome refused a write because the extension's storage is full. */
export const isQuotaError = (err) => !!err && (err.name === 'QuotaExceededError' || /quota/i.test(String(err.message || err)));

// Writes that failed on quota. Listeners (see onQuota) get a single notice, so repeated saves
// don't pile up failed writes or repeated warnings.
const quotaListeners = new Set();
export const onQuota = (fn) => { quotaListeners.add(fn); return () => quotaListeners.delete(fn); };
let quotaNotified = false;

export async function set(obj) {
  if (local) {
    try {
      await chrome.storage.local.set(obj);
      quotaNotified = false;   // a successful write re-arms the notice
      return;
    } catch (err) {
      if (isQuotaError(err)) {
        if (!quotaNotified) { quotaNotified = true; for (const fn of quotaListeners) fn(err); }
        // The data already in storage is untouched: the failed write is simply not applied.
        return;
      }
      throw err;
    }
  }
  try {
    for (const [k, v] of Object.entries(obj)) localStorage.setItem(k, JSON.stringify(v));
  } catch (err) {
    if (isQuotaError(err) && !quotaNotified) { quotaNotified = true; for (const fn of quotaListeners) fn(err); }
  }
}

export async function remove(keys) {
  if (local) return chrome.storage.local.remove(keys);
  for (const k of [].concat(keys)) localStorage.removeItem(k);
}

export async function clear() {
  if (local) return chrome.storage.local.clear();
  localStorage.clear();
}

export async function getAll() {
  if (local) return chrome.storage.local.get(null);
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    try { out[k] = JSON.parse(localStorage.getItem(k)); } catch { /* skip */ }
  }
  return out;
}

export function onChange(fn) {
  if (local && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local') fn(changes); });
  } else {
    window.addEventListener('storage', (e) => fn({ [e.key]: {} }));
  }
}

// "A new version is out": once a day BetterTab asks GitHub for the latest release and, when it's
// newer than the version installed, the new tab shows a small notice with What's new and Download.
// It can only tell you: an extension loaded with "Load unpacked" isn't updated by the browser.
//
// The only request is to api.github.com (public, no sign-in), and it sends nothing about you.
// Versions compare by their numbers: manifest "1.0.0" vs a release tagged "v1" or "v1.0.0".
import * as store from './store.js';
import { note } from './quiet-errors.js';

// ============================================================================
// SET THIS ONCE: your GitHub repository, as "owner/name" (not the full URL).
// Currently: siddiqui-furqan/lumina-tab (https://github.com/siddiqui-furqan/lumina-tab).
// The "Releases" link in Settings → About uses this too.
// ============================================================================
export const REPO = 'siddiqui-furqan/lumina-tab';
export const REPO_URL = `https://github.com/${REPO}`;
export const RELEASES_URL = `${REPO_URL}/releases`;
const REPO_IS_SET = REPO.includes('/') && !REPO.startsWith('YOUR-');
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=10`;
const KEY = 'upd:last';            // { at, latest, empty } — the last check, so it runs once a day
const DISMISSED = 'upd:dismissed'; // the version whose notice you closed
const DAY = 24 * 60 * 60 * 1000;

/** The installed version, from the manifest. */
export async function currentVersion() {
  try { if (globalThis.chrome?.runtime?.getManifest) return chrome.runtime.getManifest().version; } catch { /* not an extension page */ }
  try { return (await (await fetch('manifest.json', { cache: 'no-store' })).json()).version; } catch { return '0'; }
}

const parts = (v) => String(v || '').replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
/** > 0 when a is newer than b. "v1" equals "1.0.0". */
export function compareVersions(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length, 3); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
}

export class UpdateError extends Error {
  constructor(message, { kind = 'network', status = 0 } = {}) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

export function parseRelease(j) {
  const zip = (j.assets || []).find((a) => /\.zip$/i.test(a.name))?.browser_download_url;
  return {
    version: String(j.tag_name || '').replace(/^v/i, ''),
    title: j.name || j.tag_name || '',
    notes: j.html_url || RELEASES_URL,
    download: zip || j.html_url || RELEASES_URL,
    publishedAt: j.published_at || j.created_at || '',
    prerelease: !!j.prerelease,
    at: Date.now(),
  };
}

/**
 * Fetch published releases from GitHub.
 * Distinguishes empty releases (200 OK with []) from HTTP errors and network failures.
 */
export async function fetchReleases({ fetchImpl = fetch } = {}) {
  if (!REPO_IS_SET) {
    throw new UpdateError('Update checks aren’t set up yet. Add your GitHub repository in js/updates.js.', { kind: 'config' });
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  let r;
  try {
    r = await fetchImpl(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      credentials: 'omit',
      cache: 'no-store',
      signal: ctrl.signal,
    });
  } catch (err) {
    throw new UpdateError('Couldn’t reach GitHub. Check your connection and try again.', {
      kind: err?.name === 'AbortError' ? 'timeout' : 'network',
    });
  } finally {
    clearTimeout(t);
  }
  if (!r.ok) {
    if (r.status === 403 || r.status === 429) {
      throw new UpdateError(`GitHub API limit reached (${r.status}). Try again later.`, { kind: 'rate-limit', status: r.status });
    }
    if (r.status === 404) {
      throw new UpdateError('Repository releases could not be found on GitHub (404).', { kind: 'http', status: 404 });
    }
    throw new UpdateError(`GitHub returned ${r.status}. Try again later.`, { kind: 'http', status: r.status });
  }
  let raw;
  try {
    raw = await r.json();
  } catch {
    throw new UpdateError('GitHub returned an unreadable response.', { kind: 'parse', status: r.status });
  }
  if (!Array.isArray(raw)) {
    throw new UpdateError('GitHub returned an unexpected releases format.', { kind: 'parse', status: r.status });
  }
  const releases = raw.filter((item) => item && !item.draft && item.tag_name).map(parseRelease);
  const stable = releases.find((item) => !item.prerelease) || null;
  return { empty: releases.length === 0, releases, latest: stable };
}

/**
 * Detailed update and release check.
 * Returns { status: 'update'|'current'|'empty', latest, releases, version }.
 */
export async function checkUpdateStatus({ force = false, ignoreDismissed = false, fetchImpl = fetch } = {}) {
  if (!REPO_IS_SET) {
    if (force) throw new UpdateError('Update checks aren’t set up yet. Add your GitHub repository in js/updates.js.', { kind: 'config' });
    return { status: 'empty', latest: null, releases: [], version: await currentVersion() };
  }
  const got = await store.get([KEY, DISMISSED]);
  let latest = got[KEY]?.latest || null;
  let empty = !!got[KEY]?.empty;
  let releases = latest ? [latest] : [];
  if (force || !got[KEY] || Date.now() - got[KEY].at > DAY) {
    try {
      const res = await fetchReleases({ fetchImpl });
      latest = res.latest;
      empty = res.empty;
      releases = res.releases;
      await store.set({ [KEY]: { at: Date.now(), latest, empty } });
    } catch (e) {
      note('update check failed', e);
      if (force) throw e;
    }
  }
  const mine = await currentVersion();
  if (empty) {
    return { status: 'empty', latest: null, releases, version: mine };
  }
  if (!latest?.version || compareVersions(latest.version, mine) <= 0) {
    return { status: 'current', latest: null, releases, version: mine };
  }
  if (!ignoreDismissed && got[DISMISSED] === latest.version) {
    return { status: 'current', latest: null, releases, version: mine };
  }
  return { status: 'update', latest, releases, version: mine };
}

/**
 * The newer release, or null when you're up to date (or no releases exist / dismissed).
 * Asks GitHub at most once a day unless force is set (Settings → About → Check now).
 */
export async function checkForUpdate(opts = {}) {
  const res = await checkUpdateStatus(opts);
  return res.status === 'update' ? res.latest : null;
}

export const dismissUpdate = (version) => store.set({ [DISMISSED]: version });

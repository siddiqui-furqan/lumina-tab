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
export const PRODUCT_NAME = 'Lumina Tab';
export const REPO = 'siddiqui-furqan/lumina-tab';
export const REPO_URL = `https://github.com/${REPO}`;
export const RELEASES_URL = `${REPO_URL}/releases`;
const REPO_IS_SET = REPO.includes('/') && !REPO.startsWith('YOUR-');
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=10`;
const KEY = 'upd:last';            // { at, latest, empty, releases } — the last check, so it runs once a day
const DISMISSED = 'upd:dismissed'; // the version whose notice you closed
const DAY = 24 * 60 * 60 * 1000;

/** True when u points to a .zip asset hosted under this repository's GitHub Releases. */
export function isReleaseZip(u) {
  if (typeof u !== 'string' || !u.startsWith(`${RELEASES_URL}/download/`)) return false;
  try {
    return /\.zip$/i.test(new URL(u).pathname);
  } catch {
    return false;
  }
}

/** True when u points to this repository's GitHub Releases page or a specific release tag page. */
export function isReleasePage(u) {
  return typeof u === 'string' && (u === RELEASES_URL || u.startsWith(`${RELEASES_URL}/`));
}

/** The installed version, from the manifest. */
export async function currentVersion() {
  try { if (globalThis.chrome?.runtime?.getManifest) return chrome.runtime.getManifest().version; } catch { /* not an extension page */ }
  try { return (await (await fetch('manifest.json', { cache: 'no-store' })).json()).version; } catch { return '0'; }
}

const SEMVER_RE = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/i;

/** Parse an optional-v semver string into structured parts, or null when malformed. */
export function parseSemver(v) {
  const m = SEMVER_RE.exec(String(v || '').trim());
  if (!m) return null;
  const major = parseInt(m[1], 10);
  const minor = parseInt(m[2] ?? '0', 10);
  const patch = parseInt(m[3] ?? '0', 10);
  const pre = m[4] || '';
  return {
    major,
    minor,
    patch,
    pre,
    version: `${major}.${minor}.${patch}${pre ? `-${pre}` : ''}`,
  };
}

function cmpPre(a, b) {
  if (!a && !b) return 0;
  if (!a) return 1;  // stable > prerelease
  if (!b) return -1;
  const x = a.split('.'), y = b.split('.');
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] === undefined) return -1;
    if (y[i] === undefined) return 1;
    const nx = /^\d+$/.test(x[i]) ? Number(x[i]) : null;
    const ny = /^\d+$/.test(y[i]) ? Number(y[i]) : null;
    if (nx != null && ny != null) { if (nx !== ny) return nx - ny; }
    else if (nx != null) return -1;
    else if (ny != null) return 1;
    else if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  }
  return 0;
}

/** > 0 when a is newer than b. "v1" equals "1.0.0". Malformed versions compare as 0 (safe fallback). */
export function compareVersions(a, b) {
  const x = parseSemver(a), y = parseSemver(b);
  if (!x || !y) return 0;
  if (x.major !== y.major) return x.major - y.major;
  if (x.minor !== y.minor) return x.minor - y.minor;
  if (x.patch !== y.patch) return x.patch - y.patch;
  return cmpPre(x.pre, y.pre);
}

export class UpdateError extends Error {
  constructor(message, { kind = 'network', status = 0 } = {}) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

export function summarizeReleaseNotes(body = '', maxLen = 220) {
  const clean = String(body || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*\*?\*?Full Changelog\*?\*?:\s*https?:\/\/\S+\s*$/gim, '')
    .replace(/^[#>*\-\s]+/gm, '')
    .replace(/\*\*|__|\*|_|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  return clean.length > maxLen ? clean.slice(0, maxLen - 1).trimEnd() + '…' : clean;
}

export function formatLastChecked(ts, now = Date.now()) {
  const n = Number(ts) || 0;
  if (!n || n > now + 60000) return 'Not checked yet';
  const diffMin = Math.floor((now - n) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  return new Date(n).toLocaleDateString();
}

export function getInstallChannelInfo() {
  const hasUpdateUrl = (() => {
    try { return !!globalThis.chrome?.runtime?.getManifest?.().update_url; } catch { return false; }
  })();
  if (hasUpdateUrl) {
    return {
      channel: 'store',
      label: 'Managed / Store install',
      canSelfUpdate: false,
      canFolderUpdate: false,
      explanation: 'Chrome updates this extension automatically through its update channel.',
    };
  }
  const canFolderUpdate = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
  return {
    channel: 'unpacked',
    label: 'Unpacked (GitHub)',
    canSelfUpdate: false,
    canFolderUpdate,
    explanation: 'Unpacked extensions cannot replace their own files silently in Chrome. Use optional one-click folder updates (after choosing your Lumina Tab folder once), or download the ZIP and reload in chrome://extensions. Your data and settings remain intact.',
  };
}

export function parseRelease(j) {
  const sem = parseSemver(j.tag_name);
  const assets = Array.isArray(j.assets) ? j.assets : [];
  const luminaAsset = assets.find((a) => /lumina.*\.zip$/i.test(a.name || '') && isReleaseZip(a.browser_download_url));
  const anyAsset = assets.find((a) => /\.zip$/i.test(a.name || '') && isReleaseZip(a.browser_download_url));
  const chosenAsset = luminaAsset || anyAsset || null;
  const notes = isReleasePage(j.html_url) ? j.html_url : RELEASES_URL;
  const sha256 = typeof chosenAsset?.digest === 'string' && /^sha256:[0-9a-f]{64}$/i.test(chosenAsset.digest)
    ? chosenAsset.digest.toLowerCase()
    : '';
  return {
    version: sem ? sem.version : String(j.tag_name || '').replace(/^v/i, '').trim(),
    validVersion: !!sem,
    title: String(j.name || j.tag_name || '').slice(0, 120),
    summary: summarizeReleaseNotes(j.body || ''),
    notes,
    download: chosenAsset?.browser_download_url || notes,
    assetName: chosenAsset?.name ? String(chosenAsset.name).slice(0, 120) : '',
    assetSize: Number(chosenAsset?.size) || 0,
    sha256,
    publishedAt: j.published_at || j.created_at || '',
    prerelease: !!j.prerelease || !!sem?.pre,
    at: Date.now(),
  };
}

function cleanCachedRelease(rel) {
  if (!rel || typeof rel !== 'object') return null;
  const sem = parseSemver(rel.version);
  if (!sem) return null;
  const notes = isReleasePage(rel.notes) ? rel.notes : RELEASES_URL;
  const download = isReleaseZip(rel.download) ? rel.download : (isReleasePage(rel.download) ? rel.download : notes);
  return {
    version: sem.version,
    validVersion: true,
    title: String(rel.title || `Lumina Tab ${sem.version}`).slice(0, 120),
    summary: typeof rel.summary === 'string' ? rel.summary.slice(0, 260) : '',
    notes,
    download,
    assetName: typeof rel.assetName === 'string' ? rel.assetName.slice(0, 120) : '',
    assetSize: Number(rel.assetSize) || 0,
    sha256: typeof rel.sha256 === 'string' && /^sha256:[0-9a-f]{64}$/i.test(rel.sha256) ? rel.sha256.toLowerCase() : '',
    publishedAt: typeof rel.publishedAt === 'string' ? rel.publishedAt : '',
    prerelease: !!rel.prerelease || !!sem.pre,
    at: Number(rel.at) || 0,
  };
}

/**
 * Fetch published releases from GitHub.
 * Distinguishes empty releases (200 OK with []) from HTTP errors and network failures.
 * Ignores drafts and prereleases/malformed tags when selecting the latest stable version.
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
  const stableList = releases
    .filter((item) => !item.prerelease && item.validVersion)
    .sort((a, b) => compareVersions(b.version, a.version));
  const stable = stableList[0] || null;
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
  const at = Number(got[KEY]?.at) || 0;
  let empty = !!got[KEY]?.empty;
  let latest = cleanCachedRelease(got[KEY]?.latest);
  let releases = Array.isArray(got[KEY]?.releases)
    ? got[KEY].releases.map(cleanCachedRelease).filter(Boolean)
    : (latest ? [latest] : []);
  // Reject missing, invalid, future-dated, or expired cache entries.
  const stale = !got[KEY] || at <= 0 || at > Date.now() + 60000 || Date.now() - at > DAY || (!empty && !latest);
  if (force || stale) {
    try {
      const res = await fetchReleases({ fetchImpl });
      latest = res.latest;
      empty = res.empty;
      releases = res.releases;
      await store.set({ [KEY]: { at: Date.now(), latest, empty, releases } });
    } catch (e) {
      note('update check failed', e);
      if (force) throw e;
    }
  }
  const mine = await currentVersion();
  if (empty) {
    return { status: 'empty', latest: null, releases, version: mine };
  }
  if (!latest?.validVersion && latest?.version && !parseSemver(latest.version)) {
    return { status: 'current', latest: null, releases, version: mine };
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

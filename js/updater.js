// Opt-in, secure, folder-based updater for unpacked Lumina Tab installations.
//
// Design goals:
//  - Uses Chrome's File System Access API (showDirectoryPicker) only from an explicit user gesture.
//  - Persists the FileSystemDirectoryHandle in IndexedDB ('lumina-updater'), never raw paths.
//  - Validates the selected directory's manifest.json (name === 'Lumina Tab', MV3, version match)
//    and refuses Git source checkouts (.git) to avoid overwriting developer working trees.
//  - Verifies downloads come strictly from siddiqui-furqan/lumina-tab GitHub Releases, validates
//    SHA-256 digest when published (and honestly marks unverified when absent), and validates the
//    entire ZIP structure before touching a single file on disk.
//  - Backs up overwritten files in IndexedDB ('backups'), records a recovery journal ('upd:journal')
//    in extension storage, writes manifest.json LAST, and rolls back automatically on write failure.
//  - Never deletes unrelated user files, never fakes progress percentages, and never claims Chrome
//    has reloaded the running extension until the user reloads (or explicitly clicks Reload).

import { unzip } from './unzip.js';
import { compareVersions, currentVersion, isReleaseZip, PRODUCT_NAME } from './updates.js';
import * as store from './store.js';

export const DB_NAME = 'lumina-updater';
export const DB_VERSION = 2;
export const HANDLES_STORE = 'handles';
export const BACKUPS_STORE = 'backups';
export const FOLDER_KEY = 'folder';
export const JOURNAL_KEY = 'upd:journal';
export const LAST_INSTALLED_KEY = 'upd:lastInstalled';
export const EXPECTED_NAME = PRODUCT_NAME; // 'Lumina Tab'
export const EXPECTED_MANIFEST_VERSION = 3;

const MAX_FILES = 2000;
const MAX_TOTAL_BYTES = 200 * 1024 * 1024;
const MAX_PATH_DEPTH = 12;

const ALLOWED_EXTS = new Set([
  '.js', '.mjs', '.css', '.html', '.json', '.wasm',
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif', '.ico',
  '.mp4', '.webm',
  '.woff', '.woff2', '.ttf',
  '.txt', '.md', '.license',
]);

const ALLOWED_ROOT_DIRS = new Set(['js', 'assets', 'vendor']);
const ALLOWED_ROOT_FILES = new Set([
  'manifest.json', 'newtab.html', 'engine.html', 'styles.css', 'engine.css',
  'license', 'notice', 'notice.txt', 'attributions.md', 'third_party_notices.md',
  'readme.md', 'changelog.md', 'publishing.md',
]);
const RESERVED_WIN_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

let activeInstallLock = false;

const FORBIDDEN_EXTS = new Set([
  '.exe', '.dll', '.so', '.dylib', '.msi', '.bat', '.cmd', '.sh',
  '.ps1', '.psm1', '.vbs', '.vbe', '.jsm', '.jse', '.wsf', '.scr',
  '.com', '.pif', '.lnk', '.jar', '.py', '.rb', '.pl', '.php', '.bin',
]);

export class UpdaterError extends Error {
  constructor(message, { kind = 'unknown', recovered = null, details = '', cause = null } = {}) {
    super(message);
    this.name = 'UpdaterError';
    this.kind = kind;
    this.recovered = recovered;
    this.details = details;
    if (cause) this.cause = cause;
  }
}

/** True when this extension page supports opt-in folder updates via File System Access API. */
export const canUseFolderUpdater = () =>
  typeof window !== 'undefined'
  && typeof window.showDirectoryPicker === 'function'
  && typeof indexedDB !== 'undefined';

/** True when the browser exposes runtime.reload() for user-initiated reload after install. */
export const canReloadExtension = () => typeof globalThis.chrome?.runtime?.reload === 'function';

/* ---------------- IndexedDB helpers (handles + binary file backups) ---------------- */

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(HANDLES_STORE)) d.createObjectStore(HANDLES_STORE);
      if (!d.objectStoreNames.contains(BACKUPS_STORE)) d.createObjectStore(BACKUPS_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbOp(storeName, mode, fn) {
  const d = await openDb();
  return new Promise((resolve, reject) => {
    let result;
    const tx = d.transaction(storeName, mode);
    const os = tx.objectStore(storeName);
    try {
      const req = fn(os);
      if (req && 'onsuccess' in req) {
        req.onsuccess = () => { result = req.result; };
      }
    } catch (err) {
      d.close();
      reject(err);
      return;
    }
    tx.oncomplete = () => { d.close(); resolve(result); };
    tx.onerror = () => { d.close(); reject(tx.error || new Error('IndexedDB transaction failed')); };
    tx.onabort = () => { d.close(); reject(tx.error || new Error('IndexedDB transaction aborted')); };
  });
}

export function createIdbBackupStore() {
  return {
    async put(key, bytes) {
      const copy = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes);
      await idbOp(BACKUPS_STORE, 'readwrite', (os) => os.put(copy, key));
    },
    async get(key) {
      const val = await idbOp(BACKUPS_STORE, 'readonly', (os) => os.get(key));
      if (!val) return null;
      return val instanceof Uint8Array ? val : new Uint8Array(val);
    },
    async clearPrefix(prefix) {
      const d = await openDb();
      return new Promise((resolve, reject) => {
        const tx = d.transaction(BACKUPS_STORE, 'readwrite');
        const os = tx.objectStore(BACKUPS_STORE);
        const req = os.openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (!cur) return;
          if (typeof cur.key === 'string' && cur.key.startsWith(prefix)) cur.delete();
          cur.continue();
        };
        tx.oncomplete = () => { d.close(); resolve(); };
        tx.onerror = () => { d.close(); reject(tx.error); };
      });
    },
    async clearAll() {
      await idbOp(BACKUPS_STORE, 'readwrite', (os) => os.clear());
    },
  };
}

export function createStorageJournalStore(storage = store) {
  return {
    async get() {
      const got = await storage.get(JOURNAL_KEY).catch(() => ({}));
      return got?.[JOURNAL_KEY] || null;
    },
    async set(journal) {
      await storage.set({ [JOURNAL_KEY]: journal });
    },
    async clear() {
      await storage.remove(JOURNAL_KEY);
    },
  };
}

const getRawSavedHandle = () => idbOp(HANDLES_STORE, 'readonly', (os) => os.get(FOLDER_KEY)).catch(() => null);
const putRawSavedHandle = (h) => idbOp(HANDLES_STORE, 'readwrite', (os) => os.put(h, FOLDER_KEY));
export const forgetFolder = () => idbOp(HANDLES_STORE, 'readwrite', (os) => os.delete(FOLDER_KEY)).catch(() => {});

/** Query saved folder metadata without triggering any permission prompt. */
export async function getSavedFolderState({ getHandle = getRawSavedHandle } = {}) {
  const handle = await getHandle();
  if (!handle) return { hasFolder: false, name: '', permission: 'none', handle: null };
  let permission = 'prompt';
  try {
    if (typeof handle.queryPermission === 'function') {
      permission = await handle.queryPermission({ mode: 'readwrite' });
    }
  } catch {
    permission = 'denied';
  }
  return {
    hasFolder: true,
    name: String(handle.name || 'Lumina Tab folder'),
    permission,
    handle,
  };
}

/** Check (and optionally request on a user gesture) readwrite permission for a directory handle. */
export async function ensureFolderPermission(dir, { interactive = true } = {}) {
  if (!dir) return 'denied';
  try {
    const q = await dir.queryPermission({ mode: 'readwrite' });
    if (q === 'granted') return 'granted';
    if (!interactive) return q;
    const req = await dir.requestPermission({ mode: 'readwrite' });
    return req || 'denied';
  } catch {
    return 'denied';
  }
}

/* ---------------- Filesystem helpers ---------------- */

async function hasEntry(dir, name) {
  try { await dir.getDirectoryHandle(name); return true; } catch { /* not a dir */ }
  try { await dir.getFileHandle(name); return true; } catch { /* not a file */ }
  return false;
}

async function readFileBytes(dir, relPath) {
  const parts = relPath.split('/').filter(Boolean);
  let cur = dir;
  for (let i = 0; i < parts.length - 1; i++) {
    try { cur = await cur.getDirectoryHandle(parts[i]); } catch { return null; }
  }
  try {
    const fh = await cur.getFileHandle(parts.at(-1));
    const file = await fh.getFile();
    return new Uint8Array(await file.arrayBuffer());
  } catch {
    return null;
  }
}

async function readTextFile(dir, name) {
  const bytes = await readFileBytes(dir, name);
  if (!bytes) return null;
  return new TextDecoder().decode(bytes);
}

async function writeFileBytes(dir, relPath, bytes) {
  const parts = relPath.split('/').filter(Boolean);
  let cur = dir;
  for (let i = 0; i < parts.length - 1; i++) {
    cur = await cur.getDirectoryHandle(parts[i], { create: true });
  }
  const fh = await cur.getFileHandle(parts.at(-1), { create: true });
  const w = await fh.createWritable();
  try {
    await w.write(bytes);
    await w.close();
  } catch (err) {
    try { await w.abort?.(); } catch { /* ignore */ }
    throw err;
  }
}

async function removeFileIfExists(dir, relPath) {
  const parts = relPath.split('/').filter(Boolean);
  let cur = dir;
  for (let i = 0; i < parts.length - 1; i++) {
    try { cur = await cur.getDirectoryHandle(parts[i]); } catch { return false; }
  }
  try {
    if (typeof cur.removeEntry === 'function') {
      await cur.removeEntry(parts.at(-1));
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/* ---------------- Validation: Folder, Digest & ZIP Entries ---------------- */

/** Validate that a chosen directory is the running unpacked Lumina Tab installation. */
export async function validateInstallFolder(dir, runningVersion) {
  if (!dir) throw new UpdaterError('No folder selected.', { kind: 'wrong-folder' });
  if (await hasEntry(dir, '.git')) {
    throw new UpdaterError(
      'That folder is a Git repository (.git found). Update it with Git instead, or choose your unpacked Lumina Tab installation folder.',
      { kind: 'git-repo' },
    );
  }
  const raw = await readTextFile(dir, 'manifest.json');
  if (!raw) {
    throw new UpdaterError(
      'No manifest.json found in this folder. Pick the folder directly containing Lumina Tab’s manifest.json (see Details → Loaded from in chrome://extensions).',
      { kind: 'wrong-folder' },
    );
  }
  let manifest;
  try {
    manifest = JSON.parse(raw);
  } catch {
    throw new UpdaterError('The manifest.json in that folder could not be read.', { kind: 'wrong-folder' });
  }
  if (!manifest || manifest.manifest_version !== EXPECTED_MANIFEST_VERSION || manifest.name !== EXPECTED_NAME) {
    throw new UpdaterError(
      `That folder contains "${manifest?.name || 'an unknown extension'}", not ${EXPECTED_NAME}. Choose the folder ${EXPECTED_NAME} is loaded from.`,
      { kind: 'wrong-extension' },
    );
  }
  const ver = String(manifest.version || '').trim();
  const mine = runningVersion || await currentVersion();
  if (!ver || compareVersions(ver, mine) !== 0) {
    throw new UpdaterError(
      `That folder has ${EXPECTED_NAME} v${ver || '?'}, but v${mine} is running. Pick the exact folder listed under Details in chrome://extensions.`,
      { kind: 'version-mismatch', details: `Folder: ${ver || 'unknown'} · Running: ${mine}` },
    );
  }
  return { manifest, version: ver, name: String(dir.name || EXPECTED_NAME) };
}

/** Prompt the user (must run inside a user gesture), validate, and persist the folder handle. */
export async function chooseInstallFolder({
  showPicker = () => window.showDirectoryPicker({ id: 'lumina-tab', mode: 'readwrite' }),
  saveHandle = putRawSavedHandle,
  runningVersion,
} = {}) {
  if (typeof showPicker !== 'function') {
    throw new UpdaterError('Your browser does not support folder selection for in-place updates. Use Download ZIP instead.', { kind: 'unsupported' });
  }
  let dir;
  try {
    dir = await showPicker();
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new UpdaterError('Folder selection cancelled.', { kind: 'cancelled' });
    }
    throw new UpdaterError('Couldn’t open the folder picker. Please try again.', { kind: 'permission-denied', cause: err });
  }
  const perm = await ensureFolderPermission(dir, { interactive: true });
  if (perm !== 'granted') {
    throw new UpdaterError('Write permission was denied for that folder. Allow editing when prompted to enable updates.', { kind: 'permission-denied' });
  }
  const info = await validateInstallFolder(dir, runningVersion);
  await saveHandle(dir);
  return { handle: dir, ...info };
}

/** Compute lowercase SHA-256 hex digest of bytes via Web Crypto. */
export async function sha256Hex(bytes, cryptoImpl = globalThis.crypto) {
  if (!cryptoImpl?.subtle?.digest) return '';
  const buf = bytes instanceof Uint8Array
    ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    : bytes;
  const hash = await cryptoImpl.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Verify release URL provenance and published SHA-256 digest (when available).
 * Never fakes verification when GitHub did not supply a digest.
 */
export async function verifyReleaseAsset(rel, arrayBuffer, { cryptoImpl = globalThis.crypto } = {}) {
  if (!isReleaseZip(rel?.download || '')) {
    throw new UpdaterError(
      'This download URL does not match the official Lumina Tab GitHub Releases host.',
      { kind: 'untrusted-url' },
    );
  }
  const digestHex = await sha256Hex(arrayBuffer, cryptoImpl);
  const fullDigest = digestHex ? `sha256:${digestHex}` : '';
  const expected = typeof rel?.sha256 === 'string' && /^sha256:[0-9a-f]{64}$/i.test(rel.sha256)
    ? rel.sha256.toLowerCase()
    : '';
  if (expected) {
    if (!fullDigest) {
      throw new UpdaterError(
        'Could not compute SHA-256 to verify this download. Use manual Download ZIP instead.',
        { kind: 'checksum-mismatch' },
      );
    }
    if (fullDigest !== expected) {
      throw new UpdaterError(
        'Download integrity check failed (SHA-256 mismatch). Nothing was installed. Try again or download manually from GitHub.',
        { kind: 'checksum-mismatch', details: `Expected ${expected.slice(0, 19)}… · Got ${fullDigest.slice(0, 19)}…` },
      );
    }
    return { verified: true, digest: fullDigest, expected, reason: '' };
  }
  return {
    verified: false,
    digest: fullDigest,
    expected: '',
    reason: 'This release did not publish a SHA-256 digest on GitHub. Archive structure and manifest were still verified.',
  };
}

/** Reject unsafe, traversal, hidden executable, or malformed paths in a release archive. */
export function validateArchivePath(rawPath) {
  if (typeof rawPath !== 'string' || !rawPath) {
    throw new UpdaterError('Archive contains an empty file path.', { kind: 'unsafe-archive' });
  }
  if (/[\0-\x1f\x7f]/.test(rawPath)) {
    throw new UpdaterError('Archive contains invalid control characters in a file path.', { kind: 'unsafe-archive' });
  }
  if (rawPath.includes('\\') || rawPath.startsWith('/') || /^[a-zA-Z]:/.test(rawPath)) {
    throw new UpdaterError(`Archive contains an unsafe path (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  const parts = rawPath.split('/');
  if (parts.length > MAX_PATH_DEPTH) {
    throw new UpdaterError(`Archive path is nested too deeply (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  if (parts.some((p) => p === '' || p === '.' || p === '..')) {
    throw new UpdaterError(`Archive contains a path traversal entry (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  if (parts.some((p) => /[ .]$/.test(p) || RESERVED_WIN_RE.test(p))) {
    throw new UpdaterError(`Archive contains a reserved or unsafe filename (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  const leaf = parts.at(-1).toLowerCase();
  if (parts[0] === '.git' || leaf === '.env') {
    throw new UpdaterError(`Archive contains disallowed repository/environment file (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  const dot = leaf.lastIndexOf('.');
  const ext = dot >= 0 ? leaf.slice(dot) : '';
  if (ext && FORBIDDEN_EXTS.has(ext)) {
    throw new UpdaterError(`Archive contains an unsupported executable or script file (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  if (ext && !ALLOWED_EXTS.has(ext)) {
    // Allow extensionless LICENSE/README files, reject unknown binary extensions
    throw new UpdaterError(`Archive contains an unsupported file type (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  if (!ext && !['license', 'readme', 'changelog', 'notice'].includes(leaf)) {
    throw new UpdaterError(`Archive contains an unsupported extensionless file (${rawPath}).`, { kind: 'unsafe-archive' });
  }
  return parts.join('/');
}

/** Strip a single shared wrapper folder ("Lumina-Tab-v1.3.0/...") if every entry shares it. */
export function stripTopFolder(files) {
  const names = [...files.keys()];
  if (!names.length) return new Map();
  // Don't strip if manifest.json already sits at root
  if (files.has('manifest.json')) return new Map(files);
  const firstSlash = names[0].indexOf('/');
  if (firstSlash <= 0) return new Map(files);
  const top = names[0].slice(0, firstSlash + 1);
  if (!names.every((n) => n.startsWith(top))) return new Map(files);
  const out = new Map();
  for (const n of names) {
    const stripped = n.slice(top.length);
    if (!stripped) continue;
    out.set(stripped, files.get(n));
  }
  return out;
}

/** Validate archive structure, paths, duplicates, size limits, and manifest identity/version. */
export function prepareReleaseFiles(rawFiles, { expectedVersion = '', runningVersion = '' } = {}) {
  if (!(rawFiles instanceof Map) || rawFiles.size === 0) {
    throw new UpdaterError('The downloaded ZIP archive is empty.', { kind: 'invalid-zip' });
  }
  // Check raw paths first so traversal cannot be hidden by top-folder stripping.
  for (const key of rawFiles.keys()) {
    validateArchivePath(key);
  }
  const normalized = stripTopFolder(rawFiles);
  if (normalized.size > MAX_FILES) {
    throw new UpdaterError('The archive contains too many files to install safely.', { kind: 'unsafe-archive' });
  }
  const seenLower = new Set();
  const cleanFiles = new Map();
  let totalBytes = 0;
  let manifestCount = 0;

  for (const [rawKey, data] of normalized.entries()) {
    const path = validateArchivePath(rawKey);
    const lower = path.toLowerCase();
    if (seenLower.has(lower)) {
      throw new UpdaterError(`Archive contains duplicate or conflicting paths (${path}).`, { kind: 'unsafe-archive' });
    }
    seenLower.add(lower);
    const segs = path.split('/');
    if (segs.length === 1) {
      const rootFile = segs[0].toLowerCase();
      if (!ALLOWED_ROOT_FILES.has(rootFile) && !/^release_notes_[a-z0-9._-]+\.md$/i.test(segs[0])) {
        throw new UpdaterError(`Archive contains an unexpected top-level file (${path}).`, { kind: 'unsafe-archive' });
      }
    } else if (!ALLOWED_ROOT_DIRS.has(segs[0])) {
      throw new UpdaterError(`Archive contains an unexpected top-level directory (${segs[0]}/).`, { kind: 'unsafe-archive' });
    }
    if (lower.endsWith('manifest.json')) {
      manifestCount++;
      if (path !== 'manifest.json') {
        throw new UpdaterError(`Archive contains an unexpected nested manifest (${path}).`, { kind: 'unsafe-archive' });
      }
    }
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new UpdaterError('Unpacked archive exceeds the safe size limit (200 MB).', { kind: 'unsafe-archive' });
    }
    cleanFiles.set(path, bytes);
  }

  if (manifestCount !== 1 || !cleanFiles.has('manifest.json')) {
    throw new UpdaterError('The archive does not contain a single root manifest.json.', { kind: 'invalid-zip' });
  }
  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(cleanFiles.get('manifest.json')));
  } catch {
    throw new UpdaterError('The archive’s manifest.json could not be parsed.', { kind: 'invalid-zip' });
  }
  if (!manifest || manifest.manifest_version !== EXPECTED_MANIFEST_VERSION || manifest.name !== EXPECTED_NAME) {
    throw new UpdaterError(
      `The downloaded archive is not a valid ${EXPECTED_NAME} MV3 release.`,
      { kind: 'wrong-extension' },
    );
  }
  const ver = String(manifest.version || '').trim();
  if (!ver) {
    throw new UpdaterError('The archive’s manifest.json is missing a version number.', { kind: 'invalid-zip' });
  }
  if (runningVersion && compareVersions(ver, runningVersion) <= 0) {
    throw new UpdaterError(
      `The archive contains v${ver}, which is not newer than your installed v${runningVersion}.`,
      { kind: 'version-mismatch' },
    );
  }
  if (expectedVersion && compareVersions(ver, expectedVersion) !== 0) {
    throw new UpdaterError(
      `The archive contains v${ver}, which does not match expected release v${expectedVersion}.`,
      { kind: 'version-mismatch' },
    );
  }
  return { files: cleanFiles, manifest, fileCount: cleanFiles.size, totalBytes };
}

/* ---------------- Download with real Content-Length progress & AbortSignal ---------------- */

async function downloadReleaseZip(url, { fetchImpl = fetch, signal, onProgress } = {}) {
  if (!isReleaseZip(url)) {
    throw new UpdaterError('Refusing to download from an untrusted URL.', { kind: 'untrusted-url' });
  }
  let resp;
  try {
    resp = await fetchImpl(url, { credentials: 'omit', cache: 'no-store', signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw new UpdaterError('Update cancelled before installing.', { kind: 'cancelled' });
    throw new UpdaterError('Download interrupted. Check your internet connection and retry.', { kind: 'network', cause: err });
  }
  if (!resp.ok) {
    if (resp.status === 403 || resp.status === 429) {
      throw new UpdaterError(`GitHub rate limit reached (${resp.status}). Try again later or download manually.`, { kind: 'rate-limit' });
    }
    throw new UpdaterError(`Couldn’t download the release archive (HTTP ${resp.status}).`, { kind: 'http' });
  }
  const total = Number(resp.headers?.get?.('content-length')) || 0;
  if (!resp.body?.getReader) {
    const buf = await resp.arrayBuffer();
    onProgress?.({ loaded: buf.byteLength, total: buf.byteLength || total, ratio: total ? 1 : null });
    return buf;
  }
  const reader = resp.body.getReader();
  const chunks = [];
  let loaded = 0;
  try {
    for (;;) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new UpdaterError('Update cancelled before installing.', { kind: 'cancelled' });
      }
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      if (loaded > MAX_TOTAL_BYTES) {
        await reader.cancel().catch(() => {});
        throw new UpdaterError('Release ZIP exceeds the maximum allowed size (200 MB).', { kind: 'unsafe-archive' });
      }
      onProgress?.({ loaded, total, ratio: total > 0 ? Math.min(1, loaded / total) : null });
    }
  } catch (err) {
    if (err instanceof UpdaterError) throw err;
    if (err?.name === 'AbortError') throw new UpdaterError('Update cancelled before installing.', { kind: 'cancelled' });
    throw new UpdaterError('Download was interrupted before finishing. Nothing was changed.', { kind: 'network', cause: err });
  }
  const merged = new Uint8Array(loaded);
  let at = 0;
  for (const c of chunks) { merged.set(c, at); at += c.byteLength; }
  return merged.buffer;
}

/* ---------------- Transactional Backup, Write, Rollback & Recovery ---------------- */

function classifyWriteError(err) {
  const name = err?.name || '';
  if (name === 'QuotaExceededError') return { kind: 'disk-full', msg: 'Not enough disk space to finish installing the update.' };
  if (name === 'NotAllowedError' || name === 'SecurityError') return { kind: 'permission-denied', msg: 'Folder write permission was revoked during installation.' };
  return { kind: 'write-failed', msg: err?.message || 'Failed while writing updated files.' };
}

/**
 * Restore overwritten files from backups and delete files created by an interrupted update.
 * Never touches unrelated user files or files absent from the journal.
 */
export async function rollbackFromJournal(dir, journal, { backupStore, journalStore, onProgress } = {}) {
  const errors = [];
  const writtenSet = new Set(Array.isArray(journal?.writtenPaths) ? journal.writtenPaths : []);
  const backupEntries = Array.isArray(journal?.backupEntries) ? journal.backupEntries : [];
  const createdPaths = Array.isArray(journal?.createdPaths) ? journal.createdPaths : [];

  const totalSteps = backupEntries.length + createdPaths.length;
  let done = 0;

  // Restore overwritten originals (manifest.json last to stay coherent)
  const orderedBackups = [
    ...backupEntries.filter((e) => e.path !== 'manifest.json'),
    ...backupEntries.filter((e) => e.path === 'manifest.json'),
  ];
  for (const entry of orderedBackups) {
    if (writtenSet.size && !writtenSet.has(entry.path)) {
      done++;
      continue;
    }
    try {
      const orig = await backupStore.get(entry.key);
      if (!orig) {
        errors.push(`Missing backup for ${entry.path}`);
      } else {
        await writeFileBytes(dir, entry.path, orig);
      }
    } catch (err) {
      errors.push(`Restore failed for ${entry.path}: ${err?.message || err}`);
    }
    onProgress?.(++done, Math.max(1, totalSteps));
  }

  // Remove only files that this failed update newly created
  for (const path of createdPaths) {
    if (writtenSet.size && !writtenSet.has(path)) {
      done++;
      continue;
    }
    try {
      await removeFileIfExists(dir, path);
    } catch (err) {
      errors.push(`Cleanup failed for ${path}: ${err?.message || err}`);
    }
    onProgress?.(++done, Math.max(1, totalSteps));
  }

  if (errors.length === 0) {
    await backupStore.clearPrefix(journal.id + ':').catch(() => {});
    await journalStore.clear().catch(() => {});
    return { recovered: true, errors: [] };
  }
  const failedJournal = { ...journal, status: 'failed', updatedAt: Date.now(), error: errors.slice(0, 4).join('; ') };
  await journalStore.set(failedJournal).catch(() => {});
  return { recovered: false, errors };
}

/**
 * Transactional writer:
 *  1. Snapshots every existing file that will be overwritten into backupStore (IndexedDB).
 *  2. Tracks every new path in createdPaths (safe to remove on rollback).
 *  3. Writes upd:journal before modifying disk.
 *  4. Writes all files with manifest.json strictly LAST.
 *  5. Automatically rolls back on any write error and classifies recovery state honestly.
 */
export async function writeUpdateTransactionally(dir, files, {
  fromVersion = '',
  toVersion = '',
  journalStore = createStorageJournalStore(),
  backupStore = createIdbBackupStore(),
  signal,
  onStage,
  onProgress,
} = {}) {
  const id = `upd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const order = [...files.keys()].filter((p) => p !== 'manifest.json').sort();
  if (files.has('manifest.json')) order.push('manifest.json');

  const journal = {
    id,
    status: 'preparing',
    fromVersion,
    toVersion,
    folderName: String(dir?.name || EXPECTED_NAME),
    startedAt: Date.now(),
    updatedAt: Date.now(),
    backupEntries: [],
    createdPaths: [],
    writtenPaths: [],
    error: '',
  };

  onStage?.('preparing', 'Backing up files that will be replaced…');
  await journalStore.set(journal);

  // Step 1: backup existing files before touching disk (safe to cancel here!)
  for (let i = 0; i < order.length; i++) {
    if (signal?.aborted) {
      await backupStore.clearPrefix(id + ':').catch(() => {});
      await journalStore.clear().catch(() => {});
      throw new UpdaterError('Update cancelled before modifying any files.', { kind: 'cancelled' });
    }
    const path = order[i];
    const existing = await readFileBytes(dir, path);
    if (existing !== null) {
      const key = `${id}:${path}`;
      await backupStore.put(key, existing);
      journal.backupEntries.push({ path, key });
    } else {
      journal.createdPaths.push(path);
    }
    onProgress?.(i + 1, order.length, 'preparing');
  }

  // Step 2: commit point — write files with manifest.json LAST
  journal.status = 'writing';
  journal.updatedAt = Date.now();
  await journalStore.set(journal);
  onStage?.('installing', 'Writing updated files…');

  try {
    for (let i = 0; i < order.length; i++) {
      const path = order[i];
      if (path === 'manifest.json') {
        journal.updatedAt = Date.now();
        await journalStore.set(journal);
      }
      await writeFileBytes(dir, path, files.get(path));
      journal.writtenPaths.push(path);
      if (i % 15 === 14) {
        journal.updatedAt = Date.now();
        await journalStore.set(journal);
      }
      onProgress?.(i + 1, order.length, 'installing');
    }
  } catch (err) {
    const info = classifyWriteError(err);
    journal.status = 'rolling-back';
    journal.updatedAt = Date.now();
    journal.error = info.msg;
    await journalStore.set(journal).catch(() => {});
    onStage?.('rolling-back', 'Write failed — restoring your previous files…');

    const rb = await rollbackFromJournal(dir, journal, { backupStore, journalStore });
    if (rb.recovered) {
      throw new UpdaterError(
        `${info.msg} Your previous Lumina Tab files were restored safely.`,
        { kind: info.kind, recovered: true, cause: err },
      );
    }
    throw new UpdaterError(
      `${info.msg} Automatic rollback could not restore every file (${rb.errors[0] || 'unknown error'}). Open Recovery or reinstall from the GitHub ZIP.`,
      { kind: 'rollback-failed', recovered: false, details: rb.errors.join('; '), cause: err },
    );
  }

  // Step 3: success — remove temporary backups & recovery journal
  await backupStore.clearPrefix(id + ':').catch(() => {});
  await journalStore.clear().catch(() => {});
  return { fileCount: order.length };
}

/* ---------------- Startup Recovery API ---------------- */

export async function getRecoveryJournal({ journalStore = createStorageJournalStore() } = {}) {
  const j = await journalStore.get();
  if (!j || typeof j !== 'object') return null;
  if (!['writing', 'rolling-back', 'failed'].includes(j.status)) return null;
  return j;
}

export async function clearRecoveryJournal({
  journalStore = createStorageJournalStore(),
  backupStore = createIdbBackupStore(),
} = {}) {
  const j = await journalStore.get();
  if (j?.id) await backupStore.clearPrefix(j.id + ':').catch(() => {});
  await journalStore.clear().catch(() => {});
}

export async function getLastInstalledUpdate(storage = store) {
  const got = await storage.get(LAST_INSTALLED_KEY).catch(() => ({}));
  return got?.[LAST_INSTALLED_KEY] || null;
}

export async function recoverInterruptedUpdate(dir, {
  journalStore = createStorageJournalStore(),
  backupStore = createIdbBackupStore(),
  onProgress,
} = {}) {
  const journal = await journalStore.get();
  if (!journal) return { recovered: true, errors: [] };
  const target = dir || (await getSavedFolderState()).handle;
  if (!target) {
    throw new UpdaterError('Choose your Lumina Tab folder so previous files can be restored.', { kind: 'wrong-folder', recovered: false });
  }
  const perm = await ensureFolderPermission(target, { interactive: true });
  if (perm !== 'granted') {
    throw new UpdaterError('Write permission was denied. Grant folder permission to finish recovery.', { kind: 'permission-denied', recovered: false });
  }
  return rollbackFromJournal(target, journal, { backupStore, journalStore, onProgress });
}

/* ---------------- High-level Orchestrator ---------------- */

/**
 * Execute a full opt-in folder update for a verified GitHub release.
 * onState receives structured updates:
 *   { stage, message, progress (0..1 | null), cancellable, loaded?, total?, verified?, digest?, verificationNote?, error?, version? }
 */
export async function installRelease(rel, {
  onState = () => {},
  signal,
  runningVersion,
  dirHandle,
  fetchImpl = fetch,
  cryptoImpl = globalThis.crypto,
  journalStore = createStorageJournalStore(),
  backupStore = createIdbBackupStore(),
  storage = store,
} = {}) {
  if (activeInstallLock) {
    throw new UpdaterError('Another update is already in progress. Wait for it to finish before retrying.', { kind: 'busy' });
  }
  if (!dirHandle && !canUseFolderUpdater()) {
    throw new UpdaterError('This browser cannot update unpacked extension folders directly. Use Download ZIP instead.', { kind: 'unsupported' });
  }
  if (!isReleaseZip(rel?.download || '')) {
    throw new UpdaterError('No valid GitHub Release ZIP asset is attached to this version. Use Download ZIP or Release notes.', { kind: 'untrusted-url' });
  }
  activeInstallLock = true;
  try {

  const mine = runningVersion || await currentVersion();

  // 1. Validate folder & permission
  const dir = dirHandle || (await getSavedFolderState()).handle;
  if (!dir) {
    throw new UpdaterError('Choose your Lumina Tab installation folder first.', { kind: 'needs-folder' });
  }
  onState({ stage: 'checking-folder', message: 'Checking folder permission…', progress: null, cancellable: true });
  const perm = await ensureFolderPermission(dir, { interactive: true });
  if (perm !== 'granted') {
    throw new UpdaterError('Write permission for your Lumina Tab folder was denied or revoked.', { kind: 'permission-denied' });
  }
  await validateInstallFolder(dir, mine);

  // 2. Download ZIP with real measurable progress
  onState({ stage: 'downloading', message: `Downloading v${rel.version}…`, progress: null, cancellable: true });
  const zipBuf = await downloadReleaseZip(rel.download, {
    fetchImpl,
    signal,
    onProgress: ({ loaded, total, ratio }) => {
      const mb = (loaded / 1048576).toFixed(1);
      const totMb = total > 0 ? ` / ${(total / 1048576).toFixed(1)} MB` : ' MB';
      onState({
        stage: 'downloading',
        message: `Downloading v${rel.version}… ${mb}${totMb}`,
        progress: ratio,
        loaded,
        total,
        cancellable: true,
      });
    },
  });

  if (signal?.aborted) throw new UpdaterError('Update cancelled before installing.', { kind: 'cancelled' });

  // 3. Verify origin & SHA-256 digest (honest when digest absent)
  onState({ stage: 'verifying', message: 'Verifying download integrity…', progress: null, cancellable: true });
  const verification = await verifyReleaseAsset(rel, zipBuf, { cryptoImpl });

  if (signal?.aborted) throw new UpdaterError('Update cancelled before installing.', { kind: 'cancelled' });

  // 4. Unpack & validate archive structure + manifest
  onState({ stage: 'preparing', message: 'Inspecting archive structure…', progress: null, cancellable: true });
  let rawFiles;
  try {
    rawFiles = await unzip(zipBuf);
  } catch (err) {
    throw new UpdaterError(
      `The downloaded ZIP archive is invalid or damaged (${err?.message || 'unzip failed'}).`,
      { kind: 'invalid-zip', cause: err },
    );
  }
  const prepared = prepareReleaseFiles(rawFiles, { expectedVersion: rel.version, runningVersion: mine });

  // 5. Transactional backup + install (manifest.json LAST) + automatic rollback on failure
  const written = await writeUpdateTransactionally(dir, prepared.files, {
    fromVersion: mine,
    toVersion: prepared.manifest.version,
    journalStore,
    backupStore,
    signal,
    onStage: (stage, message) => {
      onState({
        stage,
        message,
        progress: 0,
        cancellable: stage === 'preparing',
        verificationNote: verification.reason || '',
      });
    },
    onProgress: (done, total, stage) => {
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      onState({
        stage,
        message: stage === 'preparing'
          ? `Backing up current files (${done}/${total})…`
          : `Installing v${prepared.manifest.version} (${done}/${total})…`,
        progress: total > 0 ? done / total : null,
        cancellable: stage === 'preparing',
        pct,
      });
    },
  });

  const record = {
    version: prepared.manifest.version,
    at: Date.now(),
    verified: verification.verified,
    digest: verification.digest,
    verificationNote: verification.reason,
    folderName: String(dir.name || EXPECTED_NAME),
    fileCount: written.fileCount,
  };
  await storage.set({ [LAST_INSTALLED_KEY]: record });

  onState({
    stage: 'success',
    message: `Lumina Tab v${prepared.manifest.version} files installed.`,
    progress: 1,
    cancellable: false,
    version: prepared.manifest.version,
    verified: verification.verified,
    verificationNote: verification.reason,
  });
  return { ...record, reloadRequired: true };
  } finally {
    activeInstallLock = false;
  }
}

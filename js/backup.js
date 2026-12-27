// Complete Backup & Restore for Lumina Tab.
// Exports a versioned ZIP archive (manifest.json + data.json + binary assets from IndexedDB & custom icons)
// and safely restores both ZIP v2 archives and legacy { betterTab: 1 } JSON backups with validation and rollback.
import { unzip } from './unzip.js';

export const BACKUP_FORMAT = 'lumina-tab-backup';
export const BACKUP_VERSION = 2;

const AUTH_PREFIX_RE = /^(pinterest|gitlab|jira):/;
const TRANSIENT_KEY_RE = /^(pinterest|gitlab|jira|gacc|upd):/;
const TRANSIENT_EXACT = new Set(['popicons', 'bm:folders', 'wx:cache', 'tg:saved']);
const ALLOWED_LEGACY_PREFIX_RE = /^(icon|wx|watch|gh):/;

const enc = new TextEncoder();
const dec = new TextDecoder();

/* ---------------- CRC32 & ZIP writer (STORE + DEFLATE-RAW) ---------------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function deflateBytes(bytes) {
  if (typeof CompressionStream !== 'function') return { method: 0, data: bytes };
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const out = new Uint8Array(await new Response(stream).arrayBuffer());
  return out.length < bytes.length ? { method: 8, data: out } : { method: 0, data: bytes };
}

/**
 * Build a standard ZIP Blob from [{ name: string, bytes: Uint8Array, compress?: boolean }].
 * Uses STORE (method 0) for already-compressed image blobs to avoid CPU/memory spikes.
 */
export async function buildZip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0xf) << 5) | (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const raw = entry.bytes instanceof Uint8Array ? entry.bytes : new Uint8Array(entry.bytes);
    const crc = crc32(raw);
    const { method, data } = entry.compress ? await deflateBytes(raw) : { method: 0, data: raw };

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, method, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    parts.push(lfh, data);

    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, method, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    central.push(cdh);
    offset += lfh.length + data.length;
  }

  let cdSize = 0;
  for (const c of central) { parts.push(c); cdSize += c.length; }

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  parts.push(eocd);

  return new Blob(parts, { type: 'application/zip' });
}

/* ---------------- Data URI <-> Binary helpers ---------------- */

const MIME_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'image/gif': 'gif',
  'image/x-icon': 'ico',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'text/html': 'html',
};

function extForMime(mime) {
  return MIME_EXT[String(mime || '').toLowerCase()] || 'bin';
}

export function dataUrlToBytes(dataUrl) {
  const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/i.exec(String(dataUrl || ''));
  if (!m) return null;
  const mime = (m[1] || 'application/octet-stream').toLowerCase();
  const payload = m[3] || '';
  if (m[2]) {
    const bin = atob(payload);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { mime, bytes };
  }
  return { mime, bytes: enc.encode(decodeURIComponent(payload)) };
}

export function bytesToDataUrl(bytes, mime = 'application/octet-stream') {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

async function blobToBytes(blob) {
  if (!blob) return null;
  if (blob instanceof Uint8Array) return { bytes: blob, mime: 'application/octet-stream' };
  const buf = await blob.arrayBuffer();
  return { bytes: new Uint8Array(buf), mime: blob.type || 'application/octet-stream' };
}

/* ---------------- Sanitization & Summary ---------------- */

function cloneJson(v) {
  return v == null ? v : JSON.parse(JSON.stringify(v));
}

function stripSensitiveState(rawState) {
  const st = cloneJson(rawState);
  for (const w of st?.shared?.widgets || []) {
    if (w?.type === 'agenda' && w.data?.url) delete w.data.url;
  }
  for (const p of st?.profiles || []) {
    for (const w of p?.widgets || []) {
      if (w?.type === 'agenda' && w.data?.url) delete w.data.url;
    }
  }
  return st;
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isValidApp = (a) => isObj(a) && typeof a.id === 'string' && typeof a.url === 'string';
const isValidWidget = (w) => isObj(w) && typeof w.id === 'string' && typeof w.type === 'string';
const isValidIconKey = (k, v) => /^(?:icon|iconorig):[\w-]{1,60}$/.test(k) && typeof v === 'string' && v.startsWith('data:image/') && v.length < 5e6;

function validateBackupState(rawState) {
  if (!isObj(rawState)) throw new Error('Backup data is missing valid state');
  const st = stripSensitiveState(rawState);
  if (!Array.isArray(st.profiles) || !st.profiles.length || st.profiles.length > 200) {
    throw new Error('Backup data is missing valid profiles');
  }
  for (const p of st.profiles) {
    if (!isObj(p) || typeof p.id !== 'string' || !p.id || p.id.length > 60) {
      throw new Error('Backup contains an invalid profile');
    }
    if (p.apps != null && !Array.isArray(p.apps)) throw new Error('Backup contains invalid profile apps');
    if (p.widgets != null && !Array.isArray(p.widgets)) throw new Error('Backup contains invalid profile widgets');
    p.apps = (p.apps || []).filter(isValidApp);
    p.widgets = (p.widgets || []).filter(isValidWidget);
    if (typeof p.name !== 'string') p.name = p.id;
  }
  if (st.shared != null) {
    if (!isObj(st.shared)) throw new Error('Backup contains invalid shared setup');
    if (st.shared.apps != null && !Array.isArray(st.shared.apps)) throw new Error('Backup contains invalid shared apps');
    if (st.shared.widgets != null && !Array.isArray(st.shared.widgets)) throw new Error('Backup contains invalid shared widgets');
    st.shared.apps = (st.shared.apps || []).filter(isValidApp);
    st.shared.widgets = (st.shared.widgets || []).filter(isValidWidget);
  }
  if (st.settings != null && !isObj(st.settings)) throw new Error('Backup contains invalid settings');
  if (!st.profiles.some((p) => p.id === st.activeProfile)) st.activeProfile = st.profiles[0].id;
  return st;
}

function normalizeNotesEntry(notes) {
  if (!isObj(notes) || !Array.isArray(notes.list)) return null;
  return { ...notes, list: notes.list.filter((n) => isObj(n) && typeof n.id === 'string') };
}

function summarizeData(storageData, wallpaperCount = 0, iconCount = 0) {
  const st = storageData?.state || {};
  const profiles = Array.isArray(st.profiles) ? st.profiles : [];
  const sharedApps = Array.isArray(st.shared?.apps) ? st.shared.apps.length : 0;
  const profileApps = profiles.reduce((n, p) => n + (Array.isArray(p.apps) ? p.apps.length : 0), 0);
  const sharedWidgets = Array.isArray(st.shared?.widgets) ? st.shared.widgets.length : 0;
  const profileWidgets = profiles.reduce((n, p) => n + (Array.isArray(p.widgets) ? p.widgets.length : 0), 0);
  const notes = Array.isArray(storageData?.notes?.list) ? storageData.notes.list.length : 0;
  const presets = Array.isArray(st.presets) ? st.presets.length : 0;
  return {
    profiles: profiles.length,
    splitModes: !!st.settings?.splitModes,
    sharedApps,
    profileApps,
    widgets: sharedWidgets + profileWidgets,
    notes,
    customIcons: iconCount,
    wallpapers: wallpaperCount,
    presets,
  };
}

/* ---------------- Export ---------------- */

/**
 * Create a complete, versioned Lumina Tab ZIP backup Blob + manifest metadata.
 * Excludes tokens, connected service credentials, secret calendar URLs, and transient caches.
 */
export async function createBackupArchive({ store, listWallpapers, appVersion = '1.0.0' }) {
  const all = await store.getAll();
  const data = {};
  const iconAssets = [];
  const entries = [];

  for (const [k, v] of Object.entries(all)) {
    if (TRANSIENT_KEY_RE.test(k) || TRANSIENT_EXACT.has(k)) continue;
    if (k === 'state') {
      data.state = stripSensitiveState(v);
      continue;
    }
    if ((k.startsWith('icon:') || k.startsWith('iconorig:')) && typeof v === 'string' && v.startsWith('data:')) {
      const parsed = dataUrlToBytes(v);
      if (parsed) {
        const isOrig = k.startsWith('iconorig:');
        const id = k.slice(isOrig ? 9 : 5).replace(/[^a-zA-Z0-9_-]/g, '_');
        const path = `assets/icons/${isOrig ? 'orig_' : ''}${id}.${extForMime(parsed.mime)}`;
        iconAssets.push({ storageKey: k, path, mime: parsed.mime, size: parsed.bytes.length });
        entries.push({ name: path, bytes: parsed.bytes, compress: false });
        continue;
      }
    }
    data[k] = cloneJson(v);
  }

  const wallpapers = await listWallpapers().catch(() => []);
  const wallAssets = [];
  for (const w of wallpapers) {
    if (!w?.id || !w.bg) continue;
    const safeId = String(w.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    const bgData = await blobToBytes(w.bg);
    const thumbData = w.thumb ? await blobToBytes(w.thumb) : null;
    const fgData = w.fg ? await blobToBytes(w.fg) : null;

    const bgPath = `assets/wallpapers/${safeId}/bg.${extForMime(bgData.mime)}`;
    entries.push({ name: bgPath, bytes: bgData.bytes, compress: false });

    let thumbMeta = null;
    if (thumbData) {
      const thumbPath = `assets/wallpapers/${safeId}/thumb.${extForMime(thumbData.mime)}`;
      entries.push({ name: thumbPath, bytes: thumbData.bytes, compress: false });
      thumbMeta = { path: thumbPath, mime: thumbData.mime, size: thumbData.bytes.length };
    }

    let fgMeta = null;
    if (fgData) {
      const fgPath = `assets/wallpapers/${safeId}/fg.${extForMime(fgData.mime)}`;
      entries.push({ name: fgPath, bytes: fgData.bytes, compress: false });
      fgMeta = { path: fgPath, mime: fgData.mime, size: fgData.bytes.length };
    }

    wallAssets.push({
      id: w.id,
      name: w.name || 'Wallpaper',
      createdAt: w.createdAt || Date.now(),
      kind: w.kind || 'photo',
      ...(w.mime ? { mime: w.mime } : {}),
      ...(w.width != null ? { width: w.width } : {}),
      ...(w.height != null ? { height: w.height } : {}),
      ...(w.duration != null ? { duration: w.duration } : {}),
      ...(w.attribution ? { attribution: w.attribution } : {}),
      ...(w.source ? { source: w.source } : {}),
      clockTop: w.clockTop ?? null,
      clockFade: w.clockFade ?? null,
      framing: w.framing || null,
      preset: w.preset || null,
      hasRawDepth: !!w.hasRawDepth,
      bg: { path: bgPath, mime: bgData.mime, size: bgData.bytes.length },
      fg: fgMeta,
      thumb: thumbMeta,
    });
  }

  const manifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: 'Lumina Tab',
    appVersion,
    createdAt: new Date().toISOString(),
    summary: summarizeData(data, wallAssets.length, iconAssets.length),
    exclusions: [
      'Connected service credentials (Pinterest, GitLab, Jira)',
      'Events widget secret calendar feed URLs',
      'Transient caches (update checks, weather cache, bookmark/popular caches)',
      'Native Chrome bookmarks, tab groups, and cookies',
    ],
    assets: {
      icons: iconAssets,
      wallpapers: wallAssets,
    },
  };

  entries.unshift(
    { name: 'manifest.json', bytes: enc.encode(JSON.stringify(manifest, null, 2)), compress: true },
    { name: 'data.json', bytes: enc.encode(JSON.stringify(data)), compress: true },
  );

  const blob = await buildZip(entries);
  return { blob, manifest };
}

/* ---------------- Validation & Parsing ---------------- */

function assertAssetFile(files, meta, label) {
  if (!meta?.path || typeof meta.size !== 'number' || meta.size <= 0) {
    throw new Error(`Invalid asset metadata for ${label}`);
  }
  const bytes = files.get(meta.path);
  if (!bytes) throw new Error(`Missing backup asset: ${meta.path}`);
  if (bytes.length !== meta.size) {
    throw new Error(`Corrupted backup asset (${meta.path}): expected ${meta.size} bytes, got ${bytes.length}`);
  }
  return bytes;
}

/**
 * Parse and strictly validate either a v2 ZIP backup or a legacy { betterTab: 1 } JSON backup.
 * Returns a prepared restore plan without modifying live storage.
 */
export async function parseBackupFile(file) {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  const isZip = head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;

  if (isZip || /\.zip$/i.test(file.name || '')) {
    const files = await unzip(buf);
    const manBytes = files.get('manifest.json');
    const dataBytes = files.get('data.json');
    if (!manBytes || !dataBytes) throw new Error('Backup archive is missing manifest.json or data.json');

    let manifest, data;
    try {
      manifest = JSON.parse(dec.decode(manBytes));
      data = JSON.parse(dec.decode(dataBytes));
    } catch {
      throw new Error('Backup archive contains unreadable JSON');
    }

    if (manifest?.format !== BACKUP_FORMAT || manifest?.version !== BACKUP_VERSION) {
      throw new Error(`Unsupported backup version (${manifest?.version ?? 'unknown'})`);
    }
    if (!isObj(data)) throw new Error('Backup data is unreadable');

    const storageData = {};
    for (const [k, v] of Object.entries(data)) {
      if (AUTH_PREFIX_RE.test(k) || TRANSIENT_KEY_RE.test(k) || TRANSIENT_EXACT.has(k)) continue;
      if (k === 'state') {
        storageData.state = validateBackupState(v);
      } else if (k === 'notes') {
        const cleanNotes = normalizeNotesEntry(v);
        if (cleanNotes) storageData.notes = cleanNotes;
      } else if (k.startsWith('icon:') || k.startsWith('iconorig:')) {
        if (isValidIconKey(k, v)) storageData[k] = v;
      } else if (ALLOWED_LEGACY_PREFIX_RE.test(k)) {
        storageData[k] = v;
      }
    }
    if (!storageData.state) throw new Error('Backup data is missing valid state');

    const iconAssets = manifest.assets?.icons || [];
    for (const ic of iconAssets) {
      if (!ic?.storageKey || !/^(?:icon|iconorig):[\w-]{1,60}$/.test(ic.storageKey)) throw new Error('Invalid icon asset key in manifest');
      const bytes = assertAssetFile(files, ic, ic.storageKey);
      storageData[ic.storageKey] = bytesToDataUrl(bytes, ic.mime || 'image/png');
    }

    const wallRecords = [];
    for (const w of manifest.assets?.wallpapers || []) {
      if (!w?.id || !w?.bg) throw new Error('Invalid wallpaper entry in manifest');
      const bgBytes = assertAssetFile(files, w.bg, `wallpaper ${w.id} bg`);
      const fgBytes = w.fg ? assertAssetFile(files, w.fg, `wallpaper ${w.id} fg`) : null;
      const thumbBytes = w.thumb ? assertAssetFile(files, w.thumb, `wallpaper ${w.id} thumb`) : null;
      wallRecords.push({
        id: w.id,
        name: w.name || 'Wallpaper',
        createdAt: w.createdAt || Date.now(),
        kind: w.kind || 'photo',
        ...(w.mime ? { mime: w.mime } : {}),
        ...(w.width != null ? { width: w.width } : {}),
        ...(w.height != null ? { height: w.height } : {}),
        ...(w.duration != null ? { duration: w.duration } : {}),
        ...(w.attribution ? { attribution: w.attribution } : {}),
        ...(w.source ? { source: w.source } : {}),
        ...(w.clockTop != null ? { clockTop: w.clockTop } : {}),
        ...(w.clockFade != null ? { clockFade: w.clockFade } : {}),
        ...(w.framing ? { framing: w.framing } : {}),
        ...(w.preset ? { preset: w.preset } : {}),
        ...(w.hasRawDepth ? { hasRawDepth: true } : {}),
        bg: new Blob([bgBytes], { type: w.bg.mime || 'image/jpeg' }),
        fg: fgBytes ? new Blob([fgBytes], { type: w.fg.mime || 'image/webp' }) : null,
        thumb: thumbBytes ? new Blob([thumbBytes], { type: w.thumb.mime || 'image/jpeg' }) : new Blob([bgBytes], { type: w.bg.mime || 'image/jpeg' }),
      });
    }

    return {
      kind: 'zip-v2',
      manifest,
      summary: summarizeData(storageData, wallRecords.length, iconAssets.length),
      storageData,
      wallpapers: wallRecords,
    };
  }

  // Legacy JSON backup ({ betterTab: 1, state, notes?, icon:*, wx:*, watch:*, ... })
  let raw;
  try {
    raw = JSON.parse(dec.decode(new Uint8Array(buf)));
  } catch {
    throw new Error('That file is not a valid Lumina Tab backup');
  }
  if (!isObj(raw) || !Array.isArray(raw?.state?.profiles) || !raw.state.profiles.length) {
    throw new Error('Backup file is missing Lumina Tab profiles');
  }

  const storageData = {};
  let iconCount = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'betterTab' || AUTH_PREFIX_RE.test(k) || TRANSIENT_KEY_RE.test(k) || TRANSIENT_EXACT.has(k)) continue;
    if (k === 'state') {
      storageData.state = validateBackupState(v);
    } else if (k === 'notes') {
      const cleanNotes = normalizeNotesEntry(v);
      if (cleanNotes) storageData.notes = cleanNotes;
    } else if (k.startsWith('icon:')) {
      if (isValidIconKey(k, v)) {
        storageData[k] = v;
        iconCount++;
      }
    } else if (ALLOWED_LEGACY_PREFIX_RE.test(k)) {
      storageData[k] = v;
    }
  }
  if (!storageData.state) throw new Error('Backup file is missing Lumina Tab state');

  return {
    kind: 'legacy-json',
    manifest: null,
    summary: summarizeData(storageData, 0, iconCount),
    storageData,
    wallpapers: null, // legacy JSON backups do not contain wallpaper blobs
  };
}

/* ---------------- Transactional Restore with Rollback ---------------- */

/**
 * Apply a validated backup plan atomically.
 * Captures a full rollback snapshot first, preserves auth tokens, verifies restored records,
 * and restores the original snapshot if any write or verification fails.
 */
export async function applyBackupPlan(plan, { store, listWallpapers, putWallpaper, clearWallpapers }) {
  const prevAll = await store.getAll();
  const prevWalls = await listWallpapers().catch(() => []);

  const authPreserved = {};
  const nonAuthKeys = [];
  for (const [k, v] of Object.entries(prevAll)) {
    if (AUTH_PREFIX_RE.test(k)) authPreserved[k] = v;
    else nonAuthKeys.push(k);
  }

  try {
    if (nonAuthKeys.length) await store.remove(nonAuthKeys);
    if (Object.keys(plan.storageData).length) {
      await store.set({ ...plan.storageData, ...authPreserved });
    }

    if (Array.isArray(plan.wallpapers)) {
      await clearWallpapers();
      for (const w of plan.wallpapers) {
        await putWallpaper(w);
      }
    }

    // Verify restored state and wallpapers
    const checkState = (await store.get('state')).state;
    if (!Array.isArray(checkState?.profiles) || checkState.profiles.length !== plan.storageData.state.profiles.length) {
      throw new Error('Restored state verification failed');
    }
    if (Array.isArray(plan.wallpapers)) {
      const checkWalls = await listWallpapers();
      if (checkWalls.length !== plan.wallpapers.length) {
        throw new Error('Restored wallpaper count verification failed');
      }
    }
  } catch (err) {
    // Rollback to pre-restore snapshot
    try {
      const curKeys = Object.keys(await store.getAll()).filter((k) => !AUTH_PREFIX_RE.test(k));
      if (curKeys.length) await store.remove(curKeys);
      const restoreOld = {};
      for (const [k, v] of Object.entries(prevAll)) {
        if (!AUTH_PREFIX_RE.test(k)) restoreOld[k] = v;
      }
      if (Object.keys(restoreOld).length) await store.set(restoreOld);

      if (Array.isArray(plan.wallpapers)) {
        await clearWallpapers();
        for (const w of prevWalls) await putWallpaper(w);
      }
    } catch { /* best-effort rollback */ }
    throw err;
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';

// Stub browser globals required by js/quiet-errors.js / js/store.js when importing in Node
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.window = globalThis.window || { addEventListener: () => {} };
globalThis.localStorage = globalThis.localStorage || {
  getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {}, length: 0, key: () => null,
};

const {
  validateArchivePath,
  stripTopFolder,
  prepareReleaseFiles,
  validateInstallFolder,
  verifyReleaseAsset,
  sha256Hex,
  chooseInstallFolder,
  getSavedFolderState,
  ensureFolderPermission,
  writeUpdateTransactionally,
  recoverInterruptedUpdate,
  getRecoveryJournal,
  installRelease,
  UpdaterError,
} = await import('../js/updater.js');
const { summarizeReleaseNotes, RELEASES_URL } = await import('../js/updates.js');
const { buildZip } = await import('../js/backup.js');

const enc = new TextEncoder();
const dec = new TextDecoder();

/** Minimal in-memory FileSystemDirectoryHandle mock with injectable write failure & permission state. */
function makeMemDir(name = 'Lumina-Tab', initialFiles = {}, { permission = 'granted', failOnPath = null, failError = null } = {}) {
  const files = new Map();
  for (const [k, v] of Object.entries(initialFiles)) {
    files.set(k, v instanceof Uint8Array ? v.slice() : enc.encode(String(v)));
  }
  const state = { permission, removed: [] };

  function makeSub(prefix) {
    return {
      name: prefix ? prefix.split('/').at(-1) : name,
      async queryPermission() { return state.permission; },
      async requestPermission() { return state.permission; },
      async getDirectoryHandle(seg, { create = false } = {}) {
        const subPrefix = prefix ? `${prefix}/${seg}` : seg;
        const exists = [...files.keys()].some((k) => k === subPrefix || k.startsWith(subPrefix + '/'));
        if (!exists && !create) {
          const e = new Error('Not found');
          e.name = 'NotFoundError';
          throw e;
        }
        return makeSub(subPrefix);
      },
      async getFileHandle(seg, { create = false } = {}) {
        const full = prefix ? `${prefix}/${seg}` : seg;
        if (!files.has(full) && !create) {
          const e = new Error('Not found');
          e.name = 'NotFoundError';
          throw e;
        }
        return {
          name: seg,
          async getFile() {
            const bytes = files.get(full) || new Uint8Array();
            return { async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); } };
          },
          async createWritable() {
            let pending = null;
            return {
              async write(data) {
                if (failOnPath && full === failOnPath) {
                  throw failError || Object.assign(new Error('Disk full'), { name: 'QuotaExceededError' });
                }
                pending = data instanceof Uint8Array ? data.slice() : new Uint8Array(data);
              },
              async close() {
                if (pending !== null) files.set(full, pending);
              },
              async abort() { pending = null; },
            };
          },
        };
      },
      async removeEntry(seg) {
        const full = prefix ? `${prefix}/${seg}` : seg;
        if (!files.has(full)) {
          const e = new Error('Not found');
          e.name = 'NotFoundError';
          throw e;
        }
        files.delete(full);
        state.removed.push(full);
      },
    };
  }

  const handle = makeSub('');
  handle._files = files;
  handle._state = state;
  return handle;
}

function makeMemJournalStore(initial = null) {
  let val = initial ? structuredClone(initial) : null;
  return {
    get value() { return val; },
    async get() { return val ? structuredClone(val) : null; },
    async set(j) { val = structuredClone(j); },
    async clear() { val = null; },
  };
}

function makeMemBackupStore() {
  const map = new Map();
  return {
    map,
    async put(k, b) { map.set(k, b.slice()); },
    async get(k) { return map.get(k)?.slice() || null; },
    async clearPrefix(prefix) { for (const k of [...map.keys()]) if (k.startsWith(prefix)) map.delete(k); },
    async clearAll() { map.clear(); },
  };
}

function makeMemKV() {
  const data = {};
  return {
    data,
    async get(k) { return k in data ? { [k]: structuredClone(data[k]) } : {}; },
    async set(obj) { Object.assign(data, structuredClone(obj)); },
    async remove(k) { delete data[k]; },
  };
}

test('validateInstallFolder accepts matching Lumina MV3 folder and rejects .git, wrong ext, or version mismatch', async () => {
  const okDir = makeMemDir('Lumina-Tab', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }),
  });
  const res = await validateInstallFolder(okDir, '1.2.0');
  assert.equal(res.version, '1.2.0');

  const gitDir = makeMemDir('Lumina-Tab', {
    '.git/HEAD': 'ref: refs/heads/main',
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }),
  });
  await assert.rejects(() => validateInstallFolder(gitDir, '1.2.0'), (e) => e instanceof UpdaterError && e.kind === 'git-repo');

  const noManifest = makeMemDir('Random', { 'README.md': 'hi' });
  await assert.rejects(() => validateInstallFolder(noManifest, '1.2.0'), (e) => e instanceof UpdaterError && e.kind === 'wrong-folder');

  const wrongExt = makeMemDir('Other', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Other Extension', version: '1.2.0' }),
  });
  await assert.rejects(() => validateInstallFolder(wrongExt, '1.2.0'), (e) => e instanceof UpdaterError && e.kind === 'wrong-extension');

  const wrongVer = makeMemDir('Lumina-Tab', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.1.0' }),
  });
  await assert.rejects(() => validateInstallFolder(wrongVer, '1.2.0'), (e) => e instanceof UpdaterError && e.kind === 'version-mismatch');
});

test('folder handle persistence checks permission and handles revocation gracefully', async () => {
  let saved = null;
  const dir = makeMemDir('Lumina-Tab-v1.2.0', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }),
  });
  const chosen = await chooseInstallFolder({
    showPicker: async () => dir,
    saveHandle: async (h) => { saved = h; },
    runningVersion: '1.2.0',
  });
  assert.equal(chosen.name, 'Lumina-Tab-v1.2.0');
  assert.equal((await getSavedFolderState({ getHandle: async () => saved })).permission, 'granted');

  // Revoke permission later
  saved._state.permission = 'denied';
  assert.equal((await getSavedFolderState({ getHandle: async () => saved })).permission, 'denied');
  assert.equal(await ensureFolderPermission(saved, { interactive: true }), 'denied');

  // Denied during setup must NOT save handle
  let savedDenied = null;
  const deniedDir = makeMemDir('Denied', { 'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }) }, { permission: 'denied' });
  await assert.rejects(() => chooseInstallFolder({
    showPicker: async () => deniedDir,
    saveHandle: async (h) => { savedDenied = h; },
    runningVersion: '1.2.0',
  }), (e) => e.kind === 'permission-denied');
  assert.equal(savedDenied, null);
});

test('validateArchivePath and prepareReleaseFiles block traversal, executables, duplicates, and nested manifests', () => {
  for (const bad of ['../evil.js', 'a/../../b.js', '/etc/passwd', 'C:\\win\\a.js', 'js\\app.js', 'run.exe', 'hook.bat', '.git/config', 'js/a\0b.js', 'weird.bin']) {
    assert.throws(() => validateArchivePath(bad), UpdaterError, `Should reject ${bad}`);
  }
  assert.equal(validateArchivePath('js/app.js'), 'js/app.js');
  assert.equal(validateArchivePath('LICENSE'), 'LICENSE');

  // Single wrapper folder is stripped cleanly
  const wrapped = new Map([
    ['Lumina-Tab-1.3.0/manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' }))],
    ['Lumina-Tab-1.3.0/js/app.js', enc.encode('// v1.3.0')],
  ]);
  const prepared = prepareReleaseFiles(wrapped, { expectedVersion: '1.3.0', runningVersion: '1.2.0' });
  assert.equal(prepared.fileCount, 2);
  assert.ok(prepared.files.has('manifest.json') && prepared.files.has('js/app.js'));
  assert.equal(stripTopFolder(wrapped).size, 2);

  // Case-insensitive duplicate rejected
  const dup = new Map([
    ['manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' }))],
    ['js/App.js', enc.encode('a')],
    ['js/app.js', enc.encode('b')],
  ]);
  assert.throws(() => prepareReleaseFiles(dup, { expectedVersion: '1.3.0', runningVersion: '1.2.0' }), (e) => e.kind === 'unsafe-archive');

  // Unexpected nested manifest.json rejected
  const nestedManifest = new Map([
    ['manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' }))],
    ['sub/manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Other', version: '1.0.0' }))],
  ]);
  assert.throws(() => prepareReleaseFiles(nestedManifest, { expectedVersion: '1.3.0', runningVersion: '1.2.0' }), (e) => e.kind === 'unsafe-archive');

  // Non-upgrade version rejected
  const downgrade = new Map([
    ['manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.1.0' }))],
  ]);
  assert.throws(() => prepareReleaseFiles(downgrade, { expectedVersion: '1.1.0', runningVersion: '1.2.0' }), (e) => e.kind === 'version-mismatch');
});

test('verifyReleaseAsset strictly checks provenance and SHA-256 digest, and stays honest when digest is absent', async () => {
  const payload = enc.encode('lumina-release-zip-bytes');
  const hex = await sha256Hex(payload, webcrypto);
  const url = `${RELEASES_URL}/download/v1.3.0/Lumina-Tab-v1.3.0.zip`;

  const ok = await verifyReleaseAsset({ download: url, sha256: `sha256:${hex}` }, payload, { cryptoImpl: webcrypto });
  assert.equal(ok.verified, true);
  assert.equal(ok.digest, `sha256:${hex}`);

  await assert.rejects(
    () => verifyReleaseAsset({ download: url, sha256: `sha256:${'0'.repeat(64)}` }, payload, { cryptoImpl: webcrypto }),
    (e) => e.kind === 'checksum-mismatch',
  );

  await assert.rejects(
    () => verifyReleaseAsset({ download: 'https://evil.example/Lumina-Tab.zip', sha256: `sha256:${hex}` }, payload, { cryptoImpl: webcrypto }),
    (e) => e.kind === 'untrusted-url',
  );

  const noDigest = await verifyReleaseAsset({ download: url, sha256: '' }, payload, { cryptoImpl: webcrypto });
  assert.equal(noDigest.verified, false);
  assert.ok(noDigest.reason.includes('did not publish a SHA-256 digest'));
});

test('writeUpdateTransactionally writes manifest.json last, preserves unrelated files, and rolls back on failure', async () => {
  const dir = makeMemDir('Lumina-Tab', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }),
    'js/old.js': 'OLD_CODE',
    'user-notes.txt': 'KEEP_ME',
  });
  const journalStore = makeMemJournalStore();
  const backupStore = makeMemBackupStore();

  // Simulated failure mid-write on manifest.json -> full rollback!
  const failingDir = makeMemDir('Lumina-Tab', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }),
    'js/old.js': 'OLD_CODE',
    'user-notes.txt': 'KEEP_ME',
  }, { failOnPath: 'manifest.json' });

  const newFiles = new Map([
    ['js/old.js', enc.encode('NEW_CODE')],
    ['js/added.js', enc.encode('NEW_FILE')],
    ['manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' }))],
  ]);

  await assert.rejects(
    () => writeUpdateTransactionally(failingDir, newFiles, { fromVersion: '1.2.0', toVersion: '1.3.0', journalStore, backupStore }),
    (e) => e.kind === 'disk-full' && e.recovered === true,
  );
  // Previous file restored, newly created file removed, unrelated file untouched, journal & backups cleared
  assert.equal(dec.decode(failingDir._files.get('js/old.js')), 'OLD_CODE');
  assert.equal(failingDir._files.has('js/added.js'), false);
  assert.equal(dec.decode(failingDir._files.get('user-notes.txt')), 'KEEP_ME');
  assert.equal(await getRecoveryJournal({ journalStore }), null);
  assert.equal(backupStore.map.size, 0);

  // Full clean install preserves unrelated user file and updates manifest last
  const res = await writeUpdateTransactionally(dir, newFiles, { fromVersion: '1.2.0', toVersion: '1.3.0', journalStore, backupStore });
  assert.equal(res.fileCount, 3);
  assert.equal(dec.decode(dir._files.get('js/old.js')), 'NEW_CODE');
  assert.equal(dec.decode(dir._files.get('js/added.js')), 'NEW_FILE');
  assert.equal(JSON.parse(dec.decode(dir._files.get('manifest.json'))).version, '1.3.0');
  assert.equal(dec.decode(dir._files.get('user-notes.txt')), 'KEEP_ME');
});

test('startup interrupted update journal detection and recovery restore original files cleanly', async () => {
  const dir = makeMemDir('Lumina-Tab', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }),
    'js/app.js': 'PARTIAL_CORRUPT',
    'js/orphan.js': 'HALF_NEW',
  });
  const backupStore = makeMemBackupStore();
  await backupStore.put('upd_1:js/app.js', enc.encode('GOOD_ORIGINAL'));
  const journalStore = makeMemJournalStore({
    id: 'upd_1',
    status: 'writing',
    fromVersion: '1.2.0',
    toVersion: '1.3.0',
    folderName: 'Lumina-Tab',
    backupEntries: [{ path: 'js/app.js', key: 'upd_1:js/app.js' }],
    createdPaths: ['js/orphan.js'],
    writtenPaths: ['js/app.js', 'js/orphan.js'],
  });

  const found = await getRecoveryJournal({ journalStore });
  assert.equal(found.toVersion, '1.3.0');

  const rb = await recoverInterruptedUpdate(dir, { journalStore, backupStore });
  assert.equal(rb.recovered, true);
  assert.equal(dec.decode(dir._files.get('js/app.js')), 'GOOD_ORIGINAL');
  assert.equal(dir._files.has('js/orphan.js'), false);
  assert.equal(await getRecoveryJournal({ journalStore }), null);
});

test('end-to-end installRelease succeeds with real ZIP, SHA-256 verification, and leaves Chrome user storage intact', async () => {
  const newManifest = JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' });
  const zipBlob = await buildZip([
    { name: 'Lumina-Tab-v1.3.0/manifest.json', bytes: enc.encode(newManifest), compress: true },
    { name: 'Lumina-Tab-v1.3.0/js/app.js', bytes: enc.encode('// v1.3.0'), compress: true },
  ]);
  const zipBuf = await zipBlob.arrayBuffer();
  const sha = `sha256:${await sha256Hex(zipBuf, webcrypto)}`;
  const dir = makeMemDir('Lumina-Tab', {
    'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }),
    'js/app.js': '// v1.2.0',
  });
  const kv = makeMemKV();
  kv.data.state = { profiles: [{ id: 'p1', name: 'Regular', widgets: [{ id: 'w1' }] }] };
  const states = [];
  const res = await installRelease(
    { version: '1.3.0', download: `${RELEASES_URL}/download/v1.3.0/Lumina-Tab-v1.3.0.zip`, sha256: sha },
    {
      dirHandle: dir,
      runningVersion: '1.2.0',
      cryptoImpl: webcrypto,
      fetchImpl: async () => new Response(zipBuf, { status: 200, headers: { 'content-length': String(zipBuf.byteLength) } }),
      journalStore: makeMemJournalStore(),
      backupStore: makeMemBackupStore(),
      storage: kv,
      onState: (s) => states.push(s.stage),
    },
  );
  assert.equal(res.version, '1.3.0');
  assert.equal(res.verified, true);
  assert.equal(res.reloadRequired, true);
  assert.equal(kv.data.state.profiles[0].widgets[0].id, 'w1');
  assert.ok(states.includes('downloading') && states.includes('verifying') && states.includes('installing') && states.includes('success'));
});

test('summarizeReleaseNotes strips bare Full Changelog URLs and updater safety rules exist in AGENTS.md', () => {
  assert.equal(summarizeReleaseNotes('Full Changelog: https://github.com/siddiqui-furqan/lumina-tab/compare/v1.1.0...v1.2.0'), '');
  const agents = fs.readFileSync('AGENTS.md', 'utf8');
  assert.match(agents, /lumina-updater/);
  assert.match(agents, /upd:journal/);
  assert.match(agents, /Ownership, Licensing & Asset Attribution/);
});

test('strict allowlist allows vendor .wasm and blocks Windows reserved names, unexpected roots, and concurrent installs', async () => {
  assert.equal(validateArchivePath('vendor/ort/ort-wasm-simd-threaded.wasm'), 'vendor/ort/ort-wasm-simd-threaded.wasm');
  for (const bad of ['CON', 'NUL.txt', 'js/COM1.js', 'js/app.js ', 'assets/dot.']) {
    assert.throws(() => validateArchivePath(bad), UpdaterError, `Should reject ${bad}`);
  }
  const badRootDir = new Map([
    ['manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' }))],
    ['tests/evil.test.mjs', enc.encode('x')],
  ]);
  assert.throws(() => prepareReleaseFiles(badRootDir, { expectedVersion: '1.3.0', runningVersion: '1.2.0' }), (e) => e.kind === 'unsafe-archive');

  const badRootFile = new Map([
    ['manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' }))],
    ['surprise.html', enc.encode('<script>1</script>')],
  ]);
  assert.throws(() => prepareReleaseFiles(badRootFile, { expectedVersion: '1.3.0', runningVersion: '1.2.0' }), (e) => e.kind === 'unsafe-archive');

  const okWithWasm = new Map([
    ['manifest.json', enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' }))],
    ['vendor/ort/ort-wasm-simd-threaded.wasm', new Uint8Array([0, 97, 115, 109])],
    ['assets/wallpapers/work/ATTRIBUTIONS.md', enc.encode('# Attributions')],
  ]);
  assert.equal(prepareReleaseFiles(okWithWasm, { expectedVersion: '1.3.0', runningVersion: '1.2.0' }).fileCount, 3);

  // Concurrent install lock
  let releaseDownload;
  const dir = makeMemDir('Lumina-Tab', { 'manifest.json': JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.2.0' }) });
  const zipBlob = await buildZip([{ name: 'manifest.json', bytes: enc.encode(JSON.stringify({ manifest_version: 3, name: 'Lumina Tab', version: '1.3.0' })) }]);
  const zipBuf = await zipBlob.arrayBuffer();
  const sha = `sha256:${await sha256Hex(zipBuf, webcrypto)}`;
  const rel = { version: '1.3.0', download: `${RELEASES_URL}/download/v1.3.0/Lumina-Tab-v1.3.0.zip`, sha256: sha };
  const p1 = installRelease(rel, {
    dirHandle: dir,
    runningVersion: '1.2.0',
    cryptoImpl: webcrypto,
    journalStore: makeMemJournalStore(),
    backupStore: makeMemBackupStore(),
    storage: makeMemKV(),
    fetchImpl: () => new Promise((resolve) => {
      releaseDownload = () => resolve(new Response(zipBuf, { status: 200 }));
    }),
  });
  await new Promise((r) => setTimeout(r, 15));
  await assert.rejects(() => installRelease(rel, { dirHandle: dir, runningVersion: '1.2.0' }), (e) => e.kind === 'busy');
  releaseDownload();
  await p1;
});

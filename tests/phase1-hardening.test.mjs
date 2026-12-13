// Phase 1 hardening tests: backup/restore compatibility & rollback, update URL/timestamp
// validation, unknown widget filtering, and boot recovery behavior.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.addEventListener ??= () => {};
globalThis.window ??= globalThis;
globalThis.location ??= { href: 'chrome-extension://test/newtab.html', pathname: '/newtab.html', search: '', hash: '' };
const chromeStorage = {
  get: async () => ({}),
  set: async () => {},
  remove: async () => {},
};
globalThis.chrome = {
  storage: { local: chromeStorage, onChanged: { addListener() {} } },
  runtime: { getManifest: () => ({ version: '1.0.0' }) },
};

const { createBackupArchive, parseBackupFile, applyBackupPlan } = await import('../js/backup.js');
const { isReleaseZip, isReleasePage, parseRelease, checkUpdateStatus, RELEASES_URL } = await import('../js/updates.js');
const { isKnownWidget, WIDGET_TYPES } = await import('../js/widgets.js');

function makeMemStore(initial = {}) {
  const data = structuredClone(initial);
  return {
    data,
    async get(keys) {
      if (typeof keys === 'string') return { [keys]: data[keys] };
      const out = {};
      for (const k of keys) if (k in data) out[k] = data[k];
      return out;
    },
    async getAll() { return structuredClone(data); },
    async set(obj) { Object.assign(data, structuredClone(obj)); },
    async remove(keys) {
      for (const k of (Array.isArray(keys) ? keys : [keys])) delete data[k];
    },
  };
}

function makeFile(name, bytesOrText, type = 'application/octet-stream') {
  const blob = new Blob([bytesOrText], { type });
  blob.name = name;
  return blob;
}

function sampleState() {
  return {
    activeProfile: 'chill',
    notesAdded: true,
    wxLocSet: true,
    settings: { splitModes: true, clockSize: 1 },
    presets: [{ id: 'p1', name: 'My Preset', widgets: [] }],
    modeSettings: { work: { clockSize: 0.9 } },
    shared: {
      apps: [{ id: 'a1', name: 'Docs', url: 'https://docs.example.com' }],
      widgets: [
        { id: 'w1', type: 'todo', size: '2x2', data: { items: [] } },
        { id: 'w2', type: 'agenda', size: '2x2', data: { url: 'https://secret.example.com/ics' } },
      ],
    },
    profiles: [
      {
        id: 'chill',
        name: 'Chill',
        apps: [{ id: 'a2', name: 'Music', url: 'https://music.example.com' }],
        widgets: [{ id: 'w3', type: 'weather', size: '2x2', data: {} }],
      },
      {
        id: 'work',
        name: 'Work',
        apps: [],
        widgets: [],
      },
    ],
  };
}

test('ZIP v2 backup export/import preserves Lumina fields and strips transient/auth/secret keys', async () => {
  const store = makeMemStore({
    state: sampleState(),
    notes: { list: [{ id: 'n1', title: 'Note', body: 'Hello' }] },
    'icon:a1': 'data:image/png;base64,iVBORw0KGgo=',
    'pinterest:token': 'secret-pin',
    'upd:last': { at: Date.now(), latest: { version: '9.9.9', download: 'https://evil.example/a.zip' } },
    'gacc:list': [{ index: 0, email: 'a@example.com' }],
  });

  const { blob } = await createBackupArchive({
    store,
    listWallpapers: async () => [],
    appVersion: '1.0.0',
  });
  blob.name = 'lumina-tab-backup.zip';

  const plan = await parseBackupFile(blob);
  assert.equal(plan.kind, 'zip-v2');
  assert.equal(plan.storageData.state.profiles.length, 2);
  assert.equal(plan.storageData.state.presets.length, 1);
  assert.equal(plan.storageData.state.modeSettings.work.clockSize, 0.9);
  assert.equal(plan.storageData.state.shared.widgets[1].data.url, undefined);
  assert.equal(plan.storageData['pinterest:token'], undefined);
  assert.equal(plan.storageData['upd:last'], undefined);
  assert.equal(plan.storageData['gacc:list'], undefined);
  assert.ok(plan.storageData['icon:a1'].startsWith('data:image/png;base64,'));
});

test('Legacy JSON backup compatibility strips transient keys and validates state', async () => {
  const legacy = {
    betterTab: 1,
    state: sampleState(),
    notes: { list: [{ id: 'n1', text: 'hi' }, { bad: true }] },
    'icon:a2': 'data:image/png;base64,AAAA',
    'upd:last': { at: Date.now() },
    'gacc:at': Date.now(),
    'pinterest:tok': 'abc',
  };
  const plan = await parseBackupFile(makeFile('backup.json', JSON.stringify(legacy), 'application/json'));
  assert.equal(plan.kind, 'legacy-json');
  assert.equal(plan.storageData.notes.list.length, 1);
  assert.equal(plan.storageData['upd:last'], undefined);
  assert.equal(plan.storageData['gacc:at'], undefined);
  assert.equal(plan.storageData['pinterest:tok'], undefined);
  assert.equal(plan.storageData.state.shared.widgets[1].data.url, undefined);
});

test('Malformed backup state is rejected', async () => {
  const bad = { betterTab: 1, state: { profiles: [{ id: 'chill', apps: 'not-an-array' }] } };
  await assert.rejects(
    parseBackupFile(makeFile('bad.json', JSON.stringify(bad), 'application/json')),
    /invalid profile apps/i,
  );
});

test('Transactional restore rolls back cleanly on write failure and preserves auth tokens', async () => {
  const initialState = sampleState();
  const store = makeMemStore({
    state: initialState,
    'pinterest:token': 'keep-me',
  });
  const baseSet = store.set.bind(store);
  let failOnce = true;
  store.set = async (obj) => {
    if (failOnce && obj.state && obj.state.activeProfile === 'work') {
      failOnce = false;
      throw new Error('simulated storage quota error');
    }
    return baseSet(obj);
  };

  const newState = sampleState();
  newState.activeProfile = 'work';
  const plan = {
    kind: 'legacy-json',
    storageData: { state: newState },
    wallpapers: null,
  };

  await assert.rejects(
    applyBackupPlan(plan, {
      store,
      listWallpapers: async () => [],
      putWallpaper: async () => {},
      clearWallpapers: async () => {},
    }),
    /simulated storage quota error/,
  );

  assert.equal(store.data.state.activeProfile, 'chill');
  assert.equal(store.data['pinterest:token'], 'keep-me');
});

test('updates.js rejects untrusted release URLs and future-dated cache timestamps', async () => {
  assert.equal(isReleaseZip(`${RELEASES_URL}/download/v1.0.1/Lumina-Tab-v1.0.1.zip`), true);
  assert.equal(isReleaseZip('https://evil.example.com/Lumina-Tab.zip'), false);
  assert.equal(isReleasePage(`${RELEASES_URL}/tag/v1.0.1`), true);
  assert.equal(isReleasePage('https://evil.example.com/releases'), false);

  const parsed = parseRelease({
    tag_name: 'v1.2.0',
    name: 'Lumina Tab 1.2.0',
    html_url: 'https://evil.example.com/notes',
    assets: [{ name: 'Lumina-Tab-v1.2.0.zip', browser_download_url: 'https://evil.example.com/bad.zip' }],
  });
  assert.equal(parsed.version, '1.2.0');
  assert.equal(parsed.notes, RELEASES_URL);
  assert.equal(parsed.download, RELEASES_URL);

  // Future-dated cached upd:last must be ignored and refetched via fetchImpl
  let fetched = false;
  chromeStorage.get = async () => ({
    'upd:last': {
      at: Date.now() + 3600_000,
      latest: { version: '9.9.9', notes: 'https://evil.example.com', download: 'https://evil.example.com/x.zip' },
    },
  });

  const res = await checkUpdateStatus({
    fetchImpl: async () => {
      fetched = true;
      return new Response(JSON.stringify([{
        tag_name: 'v1.1.0',
        name: 'v1.1.0',
        html_url: `${RELEASES_URL}/tag/v1.1.0`,
        assets: [{ name: 'Lumina-Tab-v1.1.0.zip', browser_download_url: `${RELEASES_URL}/download/v1.1.0/Lumina-Tab-v1.1.0.zip` }],
      }]), { status: 200 });
    },
  });
  assert.equal(fetched, true);
  assert.equal(res.status, 'update');
  assert.equal(res.latest.version, '1.1.0');
  assert.equal(res.latest.download, `${RELEASES_URL}/download/v1.1.0/Lumina-Tab-v1.1.0.zip`);
});

test('isKnownWidget accepts Lumina widget types and rejects unknown or prototype keys', () => {
  assert.equal(isKnownWidget('todo'), true);
  assert.equal(isKnownWidget('forecast'), true);
  assert.equal(isKnownWidget('bookmarkfolders'), true);
  assert.equal(isKnownWidget('gaccounts'), true);
  assert.equal(isKnownWidget('tabgroups'), false);
  assert.equal(isKnownWidget('future_widget_xyz'), false);
  assert.equal(isKnownWidget('constructor'), false);
  assert.equal(isKnownWidget('toString'), false);
  assert.equal(isKnownWidget('__proto__'), false);
  assert.equal(isKnownWidget(null), false);
  assert.equal(isKnownWidget(123), false);
  assert.ok(Object.hasOwn(WIDGET_TYPES, 'bookmarkfolders'));
});

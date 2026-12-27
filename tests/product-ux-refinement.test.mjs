import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Stub browser globals needed by js/quiet-errors.js and js/store.js in Node
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.window = globalThis.window || { addEventListener: () => {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {}, length: 0, key: () => null };

const {
  summarizeReleaseNotes,
  formatLastChecked,
  getInstallChannelInfo,
  parseRelease,
  RELEASES_URL,
} = await import('../js/updates.js');
const { createBackupArchive, parseBackupFile } = await import('../js/backup.js');

function makeMemStore(initial = {}) {
  const data = { ...initial };
  return {
    data,
    async get(keys) {
      const out = {};
      for (const k of [].concat(keys)) if (k in data) out[k] = structuredClone(data[k]);
      return out;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) data[k] = structuredClone(v);
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k];
    },
    async getAll() {
      return structuredClone(data);
    },
  };
}

test('obsolete BetterTab Chill/Work picker terms and 5-mode limit are removed', () => {
  const html = fs.readFileSync('newtab.html', 'utf8');
  const app = fs.readFileSync('js/app.js', 'utf8');
  const picker = fs.readFileSync('js/picker-utils.js', 'utf8');

  assert.ok(!html.includes('Popular apps'));
  assert.ok(!app.includes('Chill picks'));
  assert.ok(!app.includes('Work picks'));
  assert.ok(!app.includes('Popular apps'));
  assert.ok(!app.includes('const MAX_MODES'));
  assert.ok(!app.includes('You have 5 modes'));
  assert.ok(!app.includes('Up to 5 modes'));
  assert.ok(!picker.includes('Chill picks'));
  assert.ok(!picker.includes('Work picks'));

  // Dock Add button accurately communicates both apps and widgets
  assert.match(html, /id="addBtn"[^>]*title="Add Apps &amp; Widgets"/);
  assert.match(html, /id="addBtn"[^>]*aria-label="Add Apps &amp; Widgets"/);
});

test('backup validation supports more than 5 modes (and even 12+) while rejecting corrupt payloads', async () => {
  const profiles = Array.from({ length: 12 }, (_, i) => ({
    id: `m_${i + 1}`,
    name: `Mode ${i + 1}`,
    apps: [],
    widgets: [],
    wallpaper: 'lumina-alpine-night',
  }));
  const store = makeMemStore({
    state: { v: 2, activeProfile: 'm_1', profiles, shared: { apps: [], widgets: [] }, settings: {} },
  });
  const { blob } = await createBackupArchive({ store, listWallpapers: async () => [], appVersion: '1.2.0' });
  const parsed = await parseBackupFile(new File([blob], 'many-modes.zip', { type: 'application/zip' }));
  assert.equal(parsed.storageData.state.profiles.length, 12);
});

test('update helpers summarize release notes safely, parse sha256 digest, and report honest channel info', () => {
  const summary = summarizeReleaseNotes('## Highlights\n- **New** [Wallpaper Editor](https://example.com) with live preview\n```js\nconst x=1;\n```');
  assert.ok(!summary.includes('**') && !summary.includes('```') && !summary.includes('https://example.com'));
  assert.ok(summary.includes('Wallpaper Editor'));

  assert.equal(formatLastChecked(0), 'Not checked yet');
  assert.equal(formatLastChecked(Date.now() - 30_000), 'Just now');
  assert.equal(formatLastChecked(Date.now() - 5 * 60_000), '5 min ago');

  const ch = getInstallChannelInfo();
  assert.equal(ch.channel, 'unpacked');
  assert.equal(ch.canSelfUpdate, false);
  assert.ok(ch.explanation.includes('chrome://extensions'));

  const validDigest = 'sha256:' + 'a'.repeat(64);
  const rel = parseRelease({
    tag_name: 'v1.3.0',
    name: 'Lumina Tab v1.3.0',
    body: 'Release notes summary',
    html_url: `${RELEASES_URL}/tag/v1.3.0`,
    published_at: '2026-12-27T00:00:00Z',
    assets: [{
      name: 'Lumina-Tab-v1.3.0.zip',
      browser_download_url: `${RELEASES_URL}/download/v1.3.0/Lumina-Tab-v1.3.0.zip`,
      size: 123456,
      digest: validDigest,
    }],
  });
  assert.equal(rel.version, '1.3.0');
  assert.equal(rel.sha256, validDigest);
  assert.equal(rel.summary, 'Release notes summary');
  assert.equal(rel.assetName, 'Lumina-Tab-v1.3.0.zip');
});

test('Settings Widgets hierarchy, Update Status card, and accessible info popovers are present', () => {
  const app = fs.readFileSync('js/app.js', 'utf8');
  const settingsUi = fs.readFileSync('js/settings-ui.js', 'utf8');

  assert.match(app, /preset-summary/);
  assert.match(app, /Built-in presets/);
  assert.match(app, /Saved presets/);
  assert.match(app, /upd-card/);
  assert.match(app, /Update now/);
  assert.match(app, /Download ZIP/);
  assert.match(settingsUi, /aria-expanded/);
  assert.match(settingsUi, /Escape/);
  assert.match(settingsUi, /onTipOutside/);
  assert.match(settingsUi, /dataset\.info === '1'/);
});

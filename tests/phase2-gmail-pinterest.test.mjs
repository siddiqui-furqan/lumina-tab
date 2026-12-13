// Phase 2 tests: background service worker message validation, Gmail feed/gap/cache/throttle,
// and Pinterest identity permission & OAuth flow.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.addEventListener ??= () => {};
globalThis.window ??= globalThis;
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {} };
globalThis.location ??= { href: 'chrome-extension://test/newtab.html', pathname: '/newtab.html', search: '', hash: '' };

const storageData = {};
const changeListeners = [];
const msgListeners = [];
let dnrRuleCall = null;
let runtimeSendMessageImpl = null;

globalThis.chrome = {
  runtime: {
    id: 'lumina-ext-id',
    getManifest: () => ({ version: '1.0.0' }),
    onMessage: { addListener: (fn) => msgListeners.push(fn) },
    sendMessage: (...args) => runtimeSendMessageImpl(...args),
  },
  declarativeNetRequest: {
    updateSessionRules: async (arg) => { dnrRuleCall = arg; },
  },
  identity: {
    getRedirectURL: (path) => `https://lumina-ext-id.chromiumapp.org/${path}`,
    launchWebAuthFlow: async () => '',
  },
  storage: {
    local: {
      async get(keys) {
        if (typeof keys === 'string') return { [keys]: storageData[keys] };
        const out = {};
        for (const k of keys) if (k in storageData) out[k] = storageData[k];
        return out;
      },
      async set(obj) {
        const changes = {};
        for (const [k, v] of Object.entries(obj)) {
          changes[k] = { oldValue: storageData[k], newValue: v };
          storageData[k] = structuredClone(v);
        }
        for (const fn of changeListeners) fn(changes, 'local');
      },
      async remove(keys) {
        for (const k of (Array.isArray(keys) ? keys : [keys])) delete storageData[k];
      },
    },
    onChanged: { addListener: (fn) => changeListeners.push(fn) },
  },
};

// Load classic MV3 service worker js/background.js in a VM context
const bgCode = fs.readFileSync(new URL('../js/background.js', import.meta.url), 'utf8');
let bgFetchImpl = async () => new Response('', { status: 401 });
vm.runInNewContext(bgCode, {
  chrome: globalThis.chrome,
  fetch: (...args) => bgFetchImpl(...args),
  AbortController,
  setTimeout,
  clearTimeout,
  Number,
  URL,
});

const { fetchGoogleAccounts, loadGoogleAccounts } = await import('../js/google-widget.js');
const { canSignIn, redirectUrl, signIn } = await import('../js/pinterest.js');

test('manifest.json includes background worker, identity, and declarativeNetRequestWithHostAccess', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  assert.equal(m.background?.service_worker, 'js/background.js');
  assert.ok(m.permissions.includes('identity'));
  assert.ok(m.permissions.includes('declarativeNetRequestWithHostAccess'));
});

test('background.js registers DNR rule and validates message sender & slot index', async () => {
  assert.equal(dnrRuleCall.addRules[0].action.responseHeaders[0].header, 'www-authenticate');
  assert.equal(dnrRuleCall.addRules[0].action.responseHeaders[0].operation, 'remove');

  const listener = msgListeners[0];
  assert.equal(typeof listener, 'function');

  // Reject wrong extension ID, http content script tab, and invalid slot numbers
  assert.equal(listener({ type: 'gmail-slot', u: 0 }, { id: 'other-ext' }, () => {}), false);
  assert.equal(listener({ type: 'gmail-slot', u: 0 }, { id: 'lumina-ext-id', tab: { url: 'https://evil.com' } }, () => {}), false);
  assert.equal(listener({ type: 'gmail-slot', u: -1 }, { id: 'lumina-ext-id' }, () => {}), false);
  assert.equal(listener({ type: 'gmail-slot', u: 10 }, { id: 'lumina-ext-id' }, () => {}), false);

  // Valid request returns async email
  bgFetchImpl = async () => new Response('<feed><title>Gmail - Inbox for user@example.com</title></feed>', { status: 200 });
  const res = await new Promise((resolve) => {
    const keepOpen = listener({ type: 'gmail-slot', u: 0 }, { id: 'lumina-ext-id', tab: { url: 'chrome-extension://lumina-ext-id/newtab.html' } }, resolve);
    assert.equal(keepOpen, true);
  });
  assert.deepEqual(JSON.parse(JSON.stringify(res)), { index: 0, email: 'user@example.com' });

  // Network error returns { error: true }
  bgFetchImpl = async () => { throw new Error('offline'); };
  const errRes = await new Promise((resolve) => {
    listener({ type: 'gmail-slot', u: 1 }, { id: 'lumina-ext-id' }, resolve);
  });
  assert.deepEqual(JSON.parse(JSON.stringify(errRes)), { error: true });
});

test('Gmail gap scanning finds accounts past 1 empty slot and stops after 2 consecutive empty slots', async () => {
  for (const k of Object.keys(storageData)) delete storageData[k];
  const slots = {
    0: { index: 0, email: 'first@gmail.com' },
    1: null,
    2: { index: 2, email: 'third@gmail.com' },
    3: null,
    4: null,
    5: { index: 5, email: 'unreachable@gmail.com' },
  };
  let calls = [];
  runtimeSendMessageImpl = async ({ u }) => {
    calls.push(u);
    return slots[u] ?? null;
  };

  const list = await fetchGoogleAccounts();
  assert.deepEqual(list, [
    { index: 0, email: 'first@gmail.com' },
    { index: 2, email: 'third@gmail.com' },
  ]);
  assert.deepEqual(calls, [0, 1, 2, 3, 4]);
});

test('Gmail offline error preserves cached account list and 1-minute throttle skips redundant fetches', async () => {
  for (const k of Object.keys(storageData)) delete storageData[k];
  storageData['gacc:list'] = [{ index: 0, email: 'saved@gmail.com' }];
  storageData['gacc:at'] = Date.now() - 120_000;

  let sendCalls = 0;
  runtimeSendMessageImpl = async () => {
    sendCalls++;
    return { error: true };
  };

  // Offline error preserves cached list
  const preserved = await loadGoogleAccounts({ fresh: true });
  assert.deepEqual(preserved, [{ index: 0, email: 'saved@gmail.com' }]);
  assert.equal(sendCalls, 1);

  // Within 1 minute of a successful check, non-forced loadGoogleAccounts uses cache without fetching
  storageData['gacc:at'] = Date.now() - 5000;
  sendCalls = 0;
  const throttled = await loadGoogleAccounts({ fresh: true, force: false });
  assert.deepEqual(throttled, [{ index: 0, email: 'saved@gmail.com' }]);
  assert.equal(sendCalls, 0);

  // force: true bypasses the 1-minute throttle
  runtimeSendMessageImpl = async ({ u }) => (u === 0 ? { index: 0, email: 'fresh@gmail.com' } : null);
  const forced = await loadGoogleAccounts({ fresh: true, force: true });
  assert.deepEqual(forced, [{ index: 0, email: 'fresh@gmail.com' }]);
});

test('Pinterest identity permission and OAuth signIn flow work and reject state mismatch', async () => {
  assert.equal(canSignIn(), true);
  assert.equal(redirectUrl(), 'https://lumina-ext-id.chromiumapp.org/pinterest');

  // Mismatched state is rejected
  globalThis.chrome.identity.launchWebAuthFlow = async () => 'https://lumina-ext-id.chromiumapp.org/pinterest?code=abc&state=wrong';
  await assert.rejects(signIn('app1', 'sec1'), /interrupted/i);

  // Valid state completes token exchange and profile fetch
  globalThis.chrome.identity.launchWebAuthFlow = async ({ url }) => {
    const state = new URL(url).searchParams.get('state');
    return `https://lumina-ext-id.chromiumapp.org/pinterest?code=authcode&state=${state}`;
  };
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/oauth/token')) {
      return new Response(JSON.stringify({ access_token: 'pin-tok', refresh_token: 'pin-ref', expires_in: 3600 }), { status: 200 });
    }
    if (String(url).includes('/user_account')) {
      return new Response(JSON.stringify({ username: 'lumina_user' }), { status: 200 });
    }
    throw new Error('unexpected fetch: ' + url);
  };
  try {
    const username = await signIn('app1', 'sec1');
    assert.equal(username, 'lumina_user');
    assert.equal(storageData['pinterest:auth'].token, 'pin-tok');
  } finally {
    globalThis.fetch = origFetch;
  }
});

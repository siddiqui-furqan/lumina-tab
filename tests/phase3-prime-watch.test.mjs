// Phase 3 tests: Prime Video storefront coverage in manifest.json and non-ASCII / Japanese
// title matching & poster cache isolation in js/watch-prime.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function matchPatternToRegex(pattern) {
  const [, rest] = pattern.split('://');
  const slash = rest.indexOf('/');
  const host = rest.slice(0, slash);
  const path = rest.slice(slash);
  const hostRe = host.startsWith('*.')
    ? '(?:[^/]+\\.)?' + host.slice(2).replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    : host.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  const pathRe = path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^https?://${hostRe}${pathRe}$`);
}

test('manifest.json covers all 11 Amazon /gp/video/* storefronts plus primevideo.com without broad Amazon matches', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  const prime = m.content_scripts.find((c) => c.js?.includes('js/watch-prime.js'));
  assert.ok(prime);

  const expected = [
    '*://*.primevideo.com/*',
    '*://*.amazon.in/gp/video/*',
    '*://*.amazon.com/gp/video/*',
    '*://*.amazon.co.uk/gp/video/*',
    '*://*.amazon.de/gp/video/*',
    '*://*.amazon.ca/gp/video/*',
    '*://*.amazon.com.au/gp/video/*',
    '*://*.amazon.com.mx/gp/video/*',
    '*://*.amazon.co.jp/gp/video/*',
    '*://*.amazon.fr/gp/video/*',
    '*://*.amazon.es/gp/video/*',
    '*://*.amazon.it/gp/video/*',
  ];
  for (const pat of expected) assert.ok(prime.matches.includes(pat), `Missing pattern: ${pat}`);
  assert.equal(prime.matches.length, expected.length);

  const matchers = prime.matches.map(matchPatternToRegex);
  const shouldMatch = [
    'https://www.primevideo.com/detail/0ABC',
    'https://www.amazon.ca/gp/video/detail/0ABC',
    'https://www.amazon.com.au/gp/video/detail/0ABC',
    'https://www.amazon.com.mx/gp/video/detail/0ABC',
    'https://www.amazon.co.jp/gp/video/detail/0ABC',
    'https://www.amazon.fr/gp/video/detail/0ABC',
    'https://www.amazon.es/gp/video/detail/0ABC',
    'https://www.amazon.it/gp/video/detail/0ABC',
  ];
  for (const url of shouldMatch) assert.ok(matchers.some((r) => r.test(url)), `Should match: ${url}`);

  const shouldNotMatch = [
    'https://www.amazon.co.jp/dp/B000000',
    'https://www.amazon.fr/gp/cart/view.html',
  ];
  for (const url of shouldNotMatch) assert.ok(!matchers.some((r) => r.test(url)), `Should not match: ${url}`);
});

test('watch-prime.js matches English & Japanese titles accurately and prevents empty posterKey collisions', async () => {
  const primeCode = fs.readFileSync(new URL('../js/watch-prime.js', import.meta.url), 'utf8');
  const saved = {};
  const listeners = {};
  let currentPath = '/gp/video/detail/SHOW1';
  let liveTitle = '進撃の巨人';
  let docTitle = 'Prime Video: 進撃の巨人';

  const pages = {
    '/gp/video/detail/SHOW1': '<meta property="og:title" content="進撃の巨人"><meta property="og:image" content="https://img.example/aot.jpg">',
    '/gp/video/detail/SHOW2': '<meta property="og:title" content="進撃の巨人"><meta property="og:image" content="https://img.example/aot.jpg">',
    '/gp/video/detail/EN1': '<meta property="og:title" content="The Boys - Season 3"><meta property="og:image" content="https://img.example/boys.jpg">',
  };

  class FakeVideo {
    constructor() { this.duration = 2400; this.currentTime = 120; this.paused = true; this.ended = false; }
  }
  const video = new FakeVideo();

  const ctx = {
    window: null,
    addEventListener() {},
    location: { get origin() { return 'https://www.amazon.co.jp'; }, get pathname() { return currentPath; } },
    document: {
      documentElement: {},
      get title() { return docTitle; },
      querySelector(sel) {
        if (sel === '.atvwebplayersdk-title-text') return { textContent: liveTitle };
        return null;
      },
      querySelectorAll(sel) {
        if (sel === 'video') return [video];
        return [];
      },
      addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    },
    HTMLVideoElement: FakeVideo,
    MutationObserver: class { observe() {} },
    DOMParser: class {
      parseFromString(html) {
        return {
          title: '',
          querySelector(sel) {
            const prop = sel.includes('og:title') ? 'og:title' : (sel.includes('og:image') ? 'og:image' : '');
            if (!prop) return null;
            const m = html.match(new RegExp(`property="${prop}"\\s+content="([^"]*)"`));
            return m ? { getAttribute: () => m[1] } : null;
          },
        };
      }
    },
    chrome: {
      runtime: { id: 'lumina-test' },
      storage: {
        local: {
          async get() { return { state: { settings: { continueWatching: true } } }; },
          async set(obj) { Object.assign(saved, obj); },
        },
        onChanged: { addListener() {} },
      },
    },
    fetch: async (url) => {
      const path = new URL(url).pathname;
      return { ok: true, async text() { return pages[path] || ''; } };
    },
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
  };
  ctx.window = ctx;
  vm.runInNewContext(primeCode, ctx);

  // 1. Japanese title matches fetched og:title -> keeps poster
  for (const fn of listeners.playing) fn({ target: video });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(saved['watch:prime']?.title, '進撃の巨人');
  assert.equal(saved['watch:prime']?.poster, 'https://img.example/aot.jpg');

  // 2. Different Japanese title playing while SHOW2 returns SHOW1's stale og:title -> must NOT reuse poster
  currentPath = '/gp/video/detail/SHOW2';
  liveTitle = '鬼滅の刃';
  docTitle = 'Prime Video: 鬼滅の刃';
  for (const fn of listeners.playing) fn({ target: video });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(saved['watch:prime']?.title, '鬼滅の刃');
  assert.equal(saved['watch:prime']?.poster, '');

  // 3. English title matching ("The Boys - Season 3" vs "The Boys") still preserves poster
  currentPath = '/gp/video/detail/EN1';
  liveTitle = 'The Boys';
  docTitle = 'Prime Video: The Boys';
  for (const fn of listeners.playing) fn({ target: video });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(saved['watch:prime']?.title, 'The Boys');
  assert.equal(saved['watch:prime']?.poster, 'https://img.example/boys.jpg');
});

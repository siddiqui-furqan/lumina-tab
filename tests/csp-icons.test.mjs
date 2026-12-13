// Regression tests for js/icons.js CSP-safe HTML metadata scanning (no DOMParser)
// and remote SVG sanitization in production scanPage() and resolveLocalIcon().
import test from 'node:test';
import assert from 'node:assert/strict';

const { extractHeadMetadata, sanitizeSvg, scanPage, resolveLocalIcon } = await import('../js/icons.js');

test('extractHeadMetadata handles mixed-case, quoted/unquoted on* handlers, comments, and malformed HTML without DOMParser', () => {
  const html = `<!doctype html><html><head>
    <!-- <meta property="og:site_name" content="CommentFake"> -->
    <META PROPERTY="og:site_name" CONTENT="Acme &amp; Co">
    <link rel="preload" as="style" href="/a.css" onLoad="this.onload=null" ONERROR=alert(1)>
    <link rel="icon" type="image/svg+xml" href="/logo.svg"onload=evil() sizes=any>
    <LINK rel=apple-touch-icon href='icons/touch.png' sizes="180x180" onclick='x()'>
    <script>var s = '<link rel="icon" href="/fake.svg">';</script>
    <link rel="manifest" href="app.webmanifest">
  </head><body onload=bad()><img src=x onerror=bad()><svg onload="bad()"></svg>`;

  const meta = extractHeadMetadata(html);
  assert.equal(meta.name, 'Acme & Co');
  assert.equal(meta.links.length, 4);
  assert.equal(meta.links[1].href, '/logo.svg');
  assert.equal(meta.links[1].onload, undefined);
  assert.equal(meta.links[2].href, 'icons/touch.png');
  assert.equal(meta.links[2].onclick, undefined);
  assert.ok(!meta.links.some((l) => l.href === '/fake.svg'));
});

test('scanPage resolves relative icon & manifest URLs and never calls DOMParser', async () => {
  const origFetch = globalThis.fetch;
  const origDOMParser = globalThis.DOMParser;
  globalThis.DOMParser = function () {
    throw new Error('DOMParser must not be called by scanPage');
  };

  globalThis.fetch = async (url) => {
    if (String(url) === 'https://example.test/app/') {
      return new Response(`
        <meta property="og:site_name" content="TestApp">
        <link rel="icon" href="assets/logo.svg" onload="evil()">
        <link rel="manifest" href="manifest.webmanifest">
      `, { status: 200, headers: { 'content-type': 'text/html' } });
    }
    if (String(url) === 'https://example.test/app/manifest.webmanifest') {
      return new Response(JSON.stringify({
        short_name: 'TestApp',
        icons: [{ src: 'icons/pwa-192.png', sizes: '192x192', purpose: 'maskable' }],
      }), { status: 200, headers: { 'content-type': 'application/manifest+json' } });
    }
    return new Response('', { status: 404 });
  };

  try {
    const res = await scanPage('https://example.test/app/');
    assert.equal(res.trusted, true);
    assert.equal(res.name, 'TestApp');
    assert.ok(res.candidates.some((c) => c.url === 'https://example.test/app/assets/logo.svg' && c.kind === 'site'));
    assert.ok(res.candidates.some((c) => c.url === 'https://example.test/app/icons/pwa-192.png' && c.kind === 'maskable'));
  } finally {
    globalThis.fetch = origFetch;
    globalThis.DOMParser = origDOMParser;
  }
});

test('sanitizeSvg and resolveLocalIcon strip scripts, foreignObject, back-to-back on* handlers, and javascript: hrefs while preserving legitimate SVG artwork', async () => {
  const dirtySvg = `<svg viewBox="0 0 24 24" onLoad="fetch('https://evil')"onerror=alert(1) onclick=x()><script>alert(2)</script><foreignObject><body onload="evil()"></body></foreignObject><a xlink:href="javascript:alert(3)"><path d="M0 0h24v24H0z" fill="#fff"onerror="x()"/></a></svg>`;
  const cleanSvg = sanitizeSvg(dirtySvg);
  assert.ok(cleanSvg.includes('viewBox="0 0 24 24"'));
  assert.ok(cleanSvg.includes('<path d="M0 0h24v24H0z" fill="#fff"/>'));
  assert.ok(!/onload=/i.test(cleanSvg));
  assert.ok(!/onclick=/i.test(cleanSvg));
  assert.ok(!/onerror=/i.test(cleanSvg));
  assert.ok(!/javascript:/i.test(cleanSvg));
  assert.ok(!/<script/i.test(cleanSvg));
  assert.ok(!/<foreignObject/i.test(cleanSvg));

  // Verify resolveLocalIcon sanitizes remote SVG before Blob creation
  const origFetch = globalThis.fetch;
  const origImage = globalThis.Image;
  const origDocument = globalThis.document;
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  let capturedBlob = null;

  URL.createObjectURL = (blob) => { capturedBlob = blob; return 'blob:svg'; };
  URL.revokeObjectURL = () => {};
  globalThis.Image = class {
    constructor() { this.naturalWidth = 0; this.naturalHeight = 0; } // SVG reports 0 -> imgSize treats as 512
    set src(_) { queueMicrotask(() => this.onload?.()); }
  };
  globalThis.document = {
    createElement(tag) {
      if (tag !== 'canvas') return {};
      const ctx = {
        fillStyle: '', fillRect() {}, drawImage() {},
        getImageData: () => ({ data: new Uint8ClampedArray(64 * 64 * 4).fill(255) }),
      };
      return { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,SVG' };
    },
  };
  globalThis.fetch = async (url) => {
    if (String(url) === 'https://svg-site.example/logo.svg') {
      return new Response(dirtySvg, { status: 200, headers: { 'content-type': 'image/svg+xml' } });
    }
    return new Response('', { status: 404 });
  };

  try {
    const res = await resolveLocalIcon('https://svg-site.example/', {
      name: 'SvgSite',
      page: { trusted: true, name: 'SvgSite', candidates: [{ url: 'https://svg-site.example/logo.svg', size: 512, kind: 'site' }] },
    });
    assert.equal(res.source, 'site');
    const decodedText = await capturedBlob.text();
    assert.ok(decodedText.includes('<path d="M0 0h24v24H0z" fill="#fff"/>'));
    assert.ok(!/onload=/i.test(decodedText));
    assert.ok(!/<script/i.test(decodedText));
  } finally {
    globalThis.fetch = origFetch;
    globalThis.Image = origImage;
    globalThis.document = origDocument;
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  }
});

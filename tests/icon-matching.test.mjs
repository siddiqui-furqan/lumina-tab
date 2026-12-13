// Regression tests for js/icons.js product identity matching, source priority,
// BuckBuddy protection, Gmail/Spotify/Claude/Notion resolution, and cache consistency.
import test from 'node:test';
import assert from 'node:assert/strict';

const { pickAppStoreMatch, resolveLocalIcon, ICON_PIPELINE } = await import('../js/icons.js');
const { isPopCacheFresh, resolvePickerDisplaySrc } = await import('../js/picker-utils.js');

test('ICON_PIPELINE is bumped to 7 for priority & product-identity overhaul', () => {
  assert.equal(ICON_PIPELINE, 7);
});

test('Notion rejects Notion Calendar and Notion Agents, selecting Notion: Notes, Tasks, AI', () => {
  const results = [
    {
      trackName: 'Notion Calendar',
      artistName: 'Notion Labs, Incorporated',
      sellerUrl: 'https://www.notion.so/calendar',
      artworkUrl512: 'https://img/notion-calendar.jpg',
    },
    {
      trackName: 'Notion Agents',
      artistName: 'Notion Labs, Incorporated',
      sellerUrl: 'https://www.notion.so',
      artworkUrl512: 'https://img/notion-agents.jpg',
    },
    {
      trackName: 'Notion: Notes, Tasks, AI',
      artistName: 'Notion Labs, Incorporated',
      sellerUrl: 'https://www.notion.so',
      artworkUrl512: 'https://img/notion-main.jpg',
    },
  ];
  assert.equal(pickAppStoreMatch(results, 'https://www.notion.so/', 'Notion'), 'https://img/notion-main.jpg');
});

test('Claude rejects Claude Duet by Anthropic and selects Claude by Anthropic', () => {
  const results = [
    {
      trackName: 'Claude Duet by Anthropic',
      artistName: 'Anthropic PBC',
      sellerUrl: 'https://claude.ai',
      artworkUrl512: 'https://img/claude-duet.jpg',
    },
    {
      trackName: 'Claude by Anthropic',
      artistName: 'Anthropic PBC',
      sellerUrl: 'https://claude.ai',
      artworkUrl512: 'https://img/claude-main.jpg',
    },
  ];
  assert.equal(pickAppStoreMatch(results, 'https://claude.ai/', 'Claude'), 'https://img/claude-main.jpg');
});

test('BuckBuddy fixture: rejects unrelated App Store app without matching sellerUrl or mismatched domain', () => {
  assert.equal(pickAppStoreMatch([
    { trackName: 'BuckBuddy', artistName: 'Buck Buddy LLC', artworkUrl512: 'https://img/wrong.jpg' },
    { trackName: 'BuckBuddy', artistName: 'BuckBuddy Studios', sellerUrl: 'https://other-app.com', artworkUrl512: 'https://img/wrong2.jpg' },
  ], 'https://buckbuddy.app/', 'BuckBuddy'), null);
});

test('accepts brand-prefixed Google Workspace apps when sellerUrl matches and rejects sub-products', () => {
  const cases = [
    ['https://calendar.google.com/', 'Calendar', 'Google Calendar: Get Organized', 'http://www.google.com/calendar/about', 'https://img/cal.jpg'],
    ['https://drive.google.com/', 'Drive', 'Google Drive', 'http://drive.google.com/start', 'https://img/drive.jpg'],
    ['https://docs.google.com/', 'Docs', 'Google Docs', 'http://www.google.com/docs/about/', 'https://img/docs.jpg'],
    ['https://sheets.google.com/', 'Sheets', 'Google Sheets', 'http://www.google.com/sheets/about/', 'https://img/sheets.jpg'],
  ];
  for (const [url, name, trackName, sellerUrl, art] of cases) {
    assert.equal(
      pickAppStoreMatch([
        { trackName: `${trackName} Helper`, artistName: 'Google', sellerUrl, artworkUrl512: 'https://img/helper.jpg' },
        { trackName, artistName: 'Google', sellerUrl, artworkUrl512: art },
      ], url, name),
      art,
      `Expected ${trackName} to match ${url}`,
    );
  }
});

test('resolveLocalIcon priority: PWA > Apple touch > App Store > Favicon > Letter, and Spotify/Gmail/Claude resolve accurately', async () => {
  const origFetch = globalThis.fetch;
  const origImage = globalThis.Image;
  const origDocument = globalThis.document;
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;

  URL.createObjectURL = () => 'blob:mock';
  URL.revokeObjectURL = () => {};
  globalThis.Image = class {
    constructor() { this.naturalWidth = 128; this.naturalHeight = 128; }
    set src(_) { queueMicrotask(() => this.onload?.()); }
  };
  globalThis.document = {
    createElement(tag) {
      if (tag !== 'canvas') return {};
      const ctx = {
        fillStyle: '', font: '', textAlign: '', textBaseline: '',
        createLinearGradient: () => ({ addColorStop() {} }),
        fillRect() {}, fillText() {}, drawImage() {},
        getImageData: () => ({ data: new Uint8ClampedArray(64 * 64 * 4).fill(255) }),
      };
      return { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,MOCK' };
    },
  };

  const imgResponse = () => new Response(new Uint8Array(100), { status: 200, headers: { 'content-type': 'image/png' } });

  try {
    // 1. Spotify: official PWA maskable icon wins BEFORE App Store lookup
    let itunesCalledForSpotify = false;
    globalThis.fetch = async (url) => {
      if (String(url).includes('itunes.apple.com')) { itunesCalledForSpotify = true; return new Response('{}', { status: 404 }); }
      if (String(url) === 'https://open.spotifycdn.com/cdn/images/icons/Spotify_MWP_512.png') return imgResponse();
      return new Response('', { status: 404 });
    };
    const spRes = await resolveLocalIcon('https://open.spotify.com/', {
      name: 'Spotify',
      page: {
        trusted: true,
        name: 'Spotify',
        candidates: [{ url: 'https://open.spotifycdn.com/cdn/images/icons/Spotify_MWP_512.png', size: 512, kind: 'maskable' }],
      },
    });
    assert.equal(spRes.source, 'maskable');
    assert.equal(itunesCalledForSpotify, false);

    // 2. Apple touch icon wins over App Store when PWA is absent
    let itunesCalledForTouch = false;
    globalThis.fetch = async (url) => {
      if (String(url).includes('itunes.apple.com')) { itunesCalledForTouch = true; return new Response('{}', { status: 404 }); }
      if (String(url).includes('apple-touch-icon.png')) return imgResponse();
      return new Response('', { status: 404 });
    };
    const touchRes = await resolveLocalIcon('https://claude.ai/', {
      name: 'Claude',
      page: { trusted: true, name: '', candidates: [] },
    });
    assert.equal(touchRes.source, 'touch');
    assert.equal(itunesCalledForTouch, false);

    // 3. When site icons are unavailable, verified App Store icon is used (e.g., Notion redirect)
    globalThis.fetch = async (url) => {
      if (String(url).includes('itunes.apple.com')) {
        return new Response(JSON.stringify({
          results: [
            { trackName: 'Notion Calendar', sellerUrl: 'https://www.notion.so/calendar', artworkUrl512: 'https://img/cal.jpg' },
            { trackName: 'Notion: Notes, Tasks, AI', sellerUrl: 'https://www.notion.so', artworkUrl512: 'https://img/notion.jpg' },
          ],
        }), { status: 200 });
      }
      if (String(url) === 'https://img/notion.jpg') return imgResponse();
      return new Response('', { status: 404 });
    };
    const notionRes = await resolveLocalIcon('https://www.notion.so/', {
      name: 'Notion',
      page: { trusted: false, name: '', candidates: [] },
    });
    assert.equal(notionRes.source, 'appstore');

    // 4. Gmail falls back to ssl.gstatic.com Gmail favicon when App Store is unavailable
    let hitGmailFav = false;
    globalThis.fetch = async (url) => {
      if (String(url) === 'https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico') { hitGmailFav = true; return imgResponse(); }
      return new Response('', { status: 404 });
    };
    const gmailRes = await resolveLocalIcon('https://mail.google.com/', {
      page: { trusted: false, name: '', candidates: [] },
    });
    assert.equal(hitGmailFav, true);
    assert.equal(gmailRes.source, 'favicon');

    // 5. No usable icons -> letter tile fallback
    globalThis.fetch = async () => new Response('', { status: 404 });
    const letterRes = await resolveLocalIcon('https://no-icons.example/', {
      name: 'NoIcons',
      page: { trusted: true, name: 'NoIcons', candidates: [] },
    });
    assert.equal(letterRes.source, 'letter');
  } finally {
    globalThis.fetch = origFetch;
    globalThis.Image = origImage;
    globalThis.document = origDocument;
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  }
});

test('Picker cache invalidates old ICON_PIPELINE entries while preserving custom and synced dock icons', () => {
  const ttl = 14 * 24 * 3600 * 1000;
  const now = Date.now();
  const oldEntry = { at: now, pv: 6, icon: { kind: 'data', dataUrl: 'data:image/png;base64,OLD', source: 'appstore' } };
  const freshEntry = { at: now, pv: ICON_PIPELINE, icon: { kind: 'data', dataUrl: 'data:image/png;base64,NEW', source: 'maskable' } };

  assert.equal(isPopCacheFresh(oldEntry, ICON_PIPELINE, ttl, now), false);
  assert.equal(isPopCacheFresh(freshEntry, ICON_PIPELINE, ttl, now), true);

  // Custom dock icon always wins and survives cache migration
  assert.equal(
    resolvePickerDisplaySrc({
      mine: { icon: { kind: 'data', source: 'custom', pv: 1 } },
      mineSrc: 'data:image/png;base64,CUSTOM',
      mineNeedsRefresh: false,
      savedFresh: true,
      saved: freshEntry,
    }),
    'data:image/png;base64,CUSTOM',
  );

  // When dock and picker are synced at current ICON_PIPELINE, both show identical artwork
  assert.equal(
    resolvePickerDisplaySrc({
      mine: { icon: { kind: 'data', source: 'maskable', pv: ICON_PIPELINE } },
      mineSrc: 'data:image/png;base64,NEW',
      mineNeedsRefresh: false,
      savedFresh: true,
      saved: freshEntry,
    }),
    'data:image/png;base64,NEW',
  );
});

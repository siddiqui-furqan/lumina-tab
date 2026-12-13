// Regression tests for the + App/Widget picker search bar filtering.
import test from 'node:test';
import assert from 'node:assert/strict';

const { filterPopularApps, filterWidgetEntries } = await import('../js/picker-utils.js');

const SAMPLE_POPULAR = {
  chill: [
    ['YouTube', 'https://www.youtube.com/'],
    ['Spotify', 'https://open.spotify.com/'],
  ],
  work: [
    ['Notion', 'https://www.notion.so/'],
    ['Claude', 'https://claude.ai/'],
    ['YouTube', 'https://www.youtube.com/'],
  ],
};

const SAMPLE_WIDGETS = {
  todo: { name: 'To-do', description: 'Checklist' },
  worldclock: { name: 'World clock', description: 'Time zones' },
  bookmarkfolders: { name: 'Bookmark folders', description: 'Bookmarks bar folders' },
};

test('filterPopularApps returns active tab when query is empty and searches both Chill and Work when non-empty', () => {
  const chillOnly = filterPopularApps(SAMPLE_POPULAR, 'chill', '');
  assert.deepEqual(chillOnly.map(([n]) => n), ['YouTube', 'Spotify']);

  // Searching "claude" while Chill tab is active still finds Claude from Work picks
  const crossTab = filterPopularApps(SAMPLE_POPULAR, 'chill', 'claude');
  assert.deepEqual(crossTab.map(([n]) => n), ['Claude']);

  // Duplicate hosts across Chill and Work are deduplicated
  const dedup = filterPopularApps(SAMPLE_POPULAR, 'chill', 'you');
  assert.deepEqual(dedup.map(([n]) => n), ['YouTube']);

  // Non-matching query returns empty list
  assert.deepEqual(filterPopularApps(SAMPLE_POPULAR, 'chill', 'zzzzz'), []);
});

test('filterWidgetEntries filters widgets by name and handles empty results', () => {
  assert.equal(filterWidgetEntries(SAMPLE_WIDGETS, '').length, 3);
  const clocks = filterWidgetEntries(SAMPLE_WIDGETS, 'clock');
  assert.deepEqual(clocks.map(([k]) => k), ['worldclock']);
  assert.deepEqual(filterWidgetEntries(SAMPLE_WIDGETS, 'nonexistent'), []);
});

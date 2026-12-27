// Regression tests for the Add Apps & Widgets picker category & search filtering.
import test from 'node:test';
import assert from 'node:assert/strict';

const {
  APP_CATEGORIES,
  APP_CATALOG,
  pickerHeading,
  filterCatalogApps,
  filterWidgetEntries,
} = await import('../js/picker-utils.js');

const SAMPLE_WIDGETS = {
  todo: { name: 'To-do', description: 'Checklist' },
  worldclock: { name: 'World clock', description: 'Time zones' },
  bookmarkfolders: { name: 'Bookmark folders', description: 'Bookmarks bar folders' },
};

test('pickerHeading formats dynamic active mode name cleanly', () => {
  assert.equal(pickerHeading('Regular'), 'Adding Apps to Regular');
  assert.equal(pickerHeading('Work'), 'Adding Apps to Work');
  assert.equal(pickerHeading('Gaming'), 'Adding Apps to Gaming');
  assert.equal(pickerHeading('Study Hub'), 'Adding Apps to Study Hub');
  assert.equal(pickerHeading('Gaming', { hasQuery: true }), 'Matching apps');
  assert.equal(pickerHeading('Regular', { modesVisible: false }), 'Adding Apps');
});

test('filterCatalogApps supports categories, multi-category apps, search, and deduplication', () => {
  assert.ok(APP_CATEGORIES.some((c) => c.id === 'all'));
  assert.ok(APP_CATEGORIES.some((c) => c.id === 'entertainment'));
  assert.ok(APP_CATEGORIES.some((c) => c.id === 'productivity'));
  assert.ok(APP_CATEGORIES.some((c) => c.id === 'gaming'));
  assert.ok(APP_CATEGORIES.some((c) => c.id === 'ai'));
  assert.ok(APP_CATEGORIES.some((c) => c.id === 'other'));

  // All includes every catalog entry
  assert.equal(filterCatalogApps(APP_CATALOG, 'all', '').length, APP_CATALOG.length);

  // Multi-category checks
  const gaming = filterCatalogApps(APP_CATALOG, 'gaming', '').map((a) => a.name);
  assert.ok(gaming.includes('Steam'));
  assert.ok(gaming.includes('Discord'));
  assert.ok(gaming.includes('YouTube'));

  const ai = filterCatalogApps(APP_CATALOG, 'ai', '').map((a) => a.name);
  assert.ok(ai.includes('Claude'));
  assert.ok(ai.includes('ChatGPT'));

  const prod = filterCatalogApps(APP_CATALOG, 'productivity', '').map((a) => a.name);
  assert.ok(prod.includes('Notion'));
  assert.ok(prod.includes('Claude')); // multi-category: AI + Productivity

  // Combined category + search filtering
  assert.deepEqual(
    filterCatalogApps(APP_CATALOG, 'ai', 'clau').map((a) => a.name),
    ['Claude'],
  );
  assert.deepEqual(filterCatalogApps(APP_CATALOG, 'gaming', 'notion'), []);

  // Uncategorized items fall back to 'other'
  const custom = [{ name: 'Mystery Tool', url: 'https://mystery.example/' }];
  assert.deepEqual(filterCatalogApps(custom, 'other', '').map((a) => a.name), ['Mystery Tool']);
});

test('filterWidgetEntries filters widgets by name or description and handles empty results', () => {
  assert.equal(filterWidgetEntries(SAMPLE_WIDGETS, '').length, 3);
  const clocks = filterWidgetEntries(SAMPLE_WIDGETS, 'clock');
  assert.deepEqual(clocks.map(([k]) => k), ['worldclock']);
  assert.deepEqual(filterWidgetEntries(SAMPLE_WIDGETS, 'zones').map(([k]) => k), ['worldclock']);
  assert.deepEqual(filterWidgetEntries(SAMPLE_WIDGETS, 'nonexistent'), []);
});

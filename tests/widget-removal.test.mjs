// Regression tests for safe widget removal, move-to-mode protection, Settings popup action,
// and flush-on-unload persistence (BetterTab issue #20 follow-up).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

globalThis.window ??= { addEventListener() {} };
globalThis.addEventListener ??= () => {};
const { removeWidgetFromList, hasWidgetInList } = await import('../js/widgets.js');

const ROOT = path.resolve(import.meta.dirname, '..');

test('removeWidgetFromList removes the matching valid widget by stable ID', () => {
  const list = [
    { id: 'w_a', type: 'note', data: {} },
    { id: 'w_b', type: 'todo', data: { items: [{ text: 'keep me' }] } },
    { id: 'w_c', type: 'weather', data: {} },
  ];
  const removed = removeWidgetFromList(list, { id: 'w_b', type: 'todo' });
  assert.equal(removed?.id, 'w_b');
  assert.deepEqual(list.map((w) => w.id), ['w_a', 'w_c']);
});

test('removeWidgetFromList aborts safely when widget is missing and never removes the last widget', () => {
  const list = [
    { id: 'w_a', type: 'note', data: {} },
    { id: 'w_last', type: 'weather', data: {} },
  ];
  const removed = removeWidgetFromList(list, { id: 'w_missing', type: 'note' });
  assert.equal(removed, null);
  assert.deepEqual(list.map((w) => w.id), ['w_a', 'w_last']);
  assert.equal(hasWidgetInList(list, { id: 'w_missing' }), false);
});

test('removeWidgetFromList removes the exact widget even if its index shifted during confirmation', () => {
  const wTarget = { id: 'w_target', type: 'todo', data: { items: [{ text: 'task' }] } };
  const list = [
    { id: 'w_first', type: 'note', data: {} },
    wTarget,
    { id: 'w_last', type: 'weather', data: {} },
  ];
  // Simulate another widget being removed while confirmation dialog is open
  list.shift();
  const removed = removeWidgetFromList(list, wTarget);
  assert.equal(removed?.id, 'w_target');
  assert.deepEqual(list.map((w) => w.id), ['w_last']);
});

test('removeWidgetFromList and hasWidgetInList guard stale widget move and mode switch scenarios', async () => {
  const workList = [
    { id: 'w_work_1', type: 'todo', data: { items: [{ text: 'x' }] } },
    { id: 'w_work_last', type: 'note', data: {} },
  ];
  const chillList = [
    { id: 'w_chill_1', type: 'weather', data: {} },
  ];

  // Attempt moving a widget that is no longer in the active source list
  const stale = { id: 'w_stale', type: 'note', data: {} };
  assert.equal(hasWidgetInList(workList, stale), false);
  const moved = removeWidgetFromList(workList, stale);
  assert.equal(moved, null);
  assert.deepEqual(workList.map((w) => w.id), ['w_work_1', 'w_work_last']);
  assert.deepEqual(chillList.map((w) => w.id), ['w_chill_1']);

  // Simulate switching active mode while a To-do removal confirmation is pending
  let activeList = workList;
  const target = workList[0];
  let saved = 0;

  async function simulatedRemove(w, confirmFn) {
    const snap = activeList;
    if (!hasWidgetInList(snap, w)) return false;
    if (!(await confirmFn())) return false;
    if (activeList !== snap) return false;
    const removed = removeWidgetFromList(snap, w);
    if (!removed) return false;
    saved += 1;
    return true;
  }

  const ok = await simulatedRemove(target, async () => {
    activeList = chillList; // user switched mode while dialog was open
    return true;
  });
  assert.equal(ok, false);
  assert.equal(saved, 0);
  assert.deepEqual(workList.map((w) => w.id), ['w_work_1', 'w_work_last']);
  assert.deepEqual(chillList.map((w) => w.id), ['w_chill_1']);
});

test('widgets.js source guards remove/moveToMode and adds Remove widget to drawEdit footer', async () => {
  const src = await fs.readFile(path.join(ROOT, 'js/widgets.js'), 'utf8');
  assert.equal(src.includes('list.splice(list.indexOf(w), 1)'), false, 'unsafe splice(indexOf) should be removed');

  const removeMatch = src.match(/async function remove\(w\) \{[\s\S]*?\n  \}/);
  assert.ok(removeMatch, 'remove(w) should exist');
  assert.match(removeMatch[0], /hasWidgetInList\(sourceList, w\)/);
  assert.match(removeMatch[0], /if \(getList\(\) !== sourceList\) return false;/);
  assert.match(removeMatch[0], /removeWidgetFromList\(sourceList, w\)/);

  const editMatch = src.match(/function drawEdit\(w, type, own\) \{[\s\S]*?\n  \}/);
  assert.ok(editMatch, 'drawEdit() should exist');
  assert.match(editMatch[0], /label: 'Remove widget', danger: true, run: \(\) => remove\(w\), keepClosed: true/);
  assert.match(editMatch[0], /w-menu-foot/);

  const moveMatch = src.match(/function moveToMode\(w, modeId\) \{[\s\S]*?\n  \}/);
  assert.ok(moveMatch, 'moveToMode() should exist');
  assert.match(moveMatch[0], /!target \|\| target === list \|\| !hasWidgetInList\(list, w\)/);
  assert.match(moveMatch[0], /removeWidgetFromList\(list, w\)/);
});

test('app.js flushes pending debounced save on pagehide and visibilitychange hidden', async () => {
  const src = await fs.readFile(path.join(ROOT, 'js/app.js'), 'utf8');
  assert.match(src, /function flushSave\(\)/);
  assert.match(src, /addEventListener\('pagehide', flushSave\)/);
  assert.match(src, /document\.visibilityState === 'hidden'\) flushSave\(\)/);
});

test('pending save flush persists widget removal immediately when tab hides or unloads', () => {
  const persisted = [];
  let state = { widgets: [{ id: 'w_1' }, { id: 'w_2' }] };
  let saveTimer = null;

  function flushSave() {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    persisted.push(structuredClone(state));
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 60);
  }

  removeWidgetFromList(state.widgets, { id: 'w_1' });
  save();
  assert.equal(persisted.length, 0, 'write is initially debounced');

  flushSave(); // simulates pagehide / visibilitychange hidden before 60ms elapses
  assert.equal(persisted.length, 1);
  assert.deepEqual(persisted[0].widgets.map((w) => w.id), ['w_2']);
});

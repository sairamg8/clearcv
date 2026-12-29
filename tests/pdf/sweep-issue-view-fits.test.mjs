// SWEEP: two places where the issue view ran past its own edge. A sprint named with one long word went over the
// Details box and scrolled the view sideways. And on a phone the trail "project / epic / issue" of a project with a
// long key drew the issue's key under the Copy link button: neither key could give way. fake-dom has no layout, so
// the classes are pinned.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setup, teardown, loadModule } from './harness.mjs';
import { MemoryStorage, render } from './100-r4-job-helpers.mjs';
import { KEY, issue, project, sprint } from './104-r5-brd-helpers.mjs';

before(async () => {
  await setup();
  (await import('../unit/ui-dom-harness.mjs')).patchFakeDom();
});
after(teardown);

const tokens = (el) => (el.getAttribute('class') || '').split(/\s+/);

it('a sprint\'s long name breaks inside its row', async () => {
  const { SprintPicker } = await loadModule('/src/components/board/IssueFields.jsx');
  const name = 'Donaudampfschifffahrts'.repeat(6);
  const page = await render(SprintPicker, { board: project({ mode: 'scrum', sprints: [sprint('s1', name, 'active')] }), value: 's1', onChange() {} });
  try {
    const held = page.all().filter((el) => el.tagName === 'SPAN' && el.textContent === name).at(-1);
    assert.ok(tokens(held).includes('min-w-0') && tokens(held).includes('break-words'), tokens(held).join(' '));
  } finally { await page.view.unmount(); }
});

it('the epic\'s key gives way in the trail on a phone', async () => {
  const store = await loadModule('/src/hooks/useBoardStore.js');
  const { Board } = await loadModule('/src/pages/Board.jsx');
  globalThis.localStorage = new MemoryStorage();
  const board = project({ key: 'HOUSEHOLDS', issues: [issue('e1', 1, 'Kitchen', 'c1', { type: 'epic' }), issue('i2', 2, 'Buy tiles', 'c1', { epicId: 'e1' })] });
  localStorage.setItem(KEY, JSON.stringify({ boards: [board], dataVersion: 2 }));
  store._resetBoardStoreForTest();
  store.subscribe(() => {});
  const page = await render(() => h(MemoryRouter, { initialEntries: ['/boards/p1?issue=HOUSEHOLDS-2'] },
    h(Routes, null, h(Route, { path: '/boards/:id', element: h(Board) }))), {});
  try {
    const { elements } = await import('./fake-dom.mjs');
    const trail = [...elements(page.view.document.body)].find((el) => el.tagName === 'NAV' && el.getAttribute('aria-label') === 'Issue');
    const epic = [...elements(trail)].find((el) => el.tagName === 'BUTTON');
    assert.match(epic.textContent, /HOUSEHOLDS-1/);
    assert.ok(tokens(epic).includes('min-w-0') && !tokens(epic).includes('shrink-0'), tokens(epic).join(' '));
    assert.ok([...elements(epic)].some((el) => tokens(el).includes('truncate')), 'its key is cut, not wrapped');
  } finally {
    await page.view.unmount();
    store._resetBoardStoreForTest();
    delete globalThis.localStorage;
  }
});

// SWEEP: on the job board and on a project's board every column ended under its own last card, so a card
// dragged sideways from low in a long column passed under the short column beside it, and its drop moved
// nothing. The columns are now all as tall as the tallest: no `items-start` on the row that holds them. The
// fake DOM has no layout, so this pins the classes, on the real KanbanView and Board.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setup, teardown, loadModule } from './harness.mjs';
import { MemoryStorage, acme, render } from './100-r4-job-helpers.mjs';
import { KEY, project } from './104-r5-brd-helpers.mjs';

before(setup);
after(teardown);

const tokens = (el) => (el?.getAttribute('class') || '').split(/\s+/);
/** The row of columns stretches them, and its columns do not opt out of it. */
function stretches(row, columns) {
  assert.ok(tokens(row).includes('flex'), `the row: ${tokens(row).join(' ')}`);
  assert.ok(!tokens(row).some((t) => /^items-(?!stretch)/.test(t)), `the row: ${tokens(row).join(' ')}`);
  for (const c of columns) assert.ok(!tokens(c).some((t) => /^self-(?!stretch)/.test(t)), `a column: ${tokens(c).join(' ')}`);
}

it('the job board: a short column is as tall as the longest one', async () => {
  const { KanbanView } = await loadModule('/src/components/job/KanbanView.jsx');
  const page = await render(KanbanView, { jobs: [acme], updateJob() {}, onNavigate() {}, onDelete() {} });
  try {
    const columns = page.all().filter((el) => el.tagName === 'SECTION');
    assert.equal(columns.length, 8);
    stretches(columns[0].parentNode, columns);
  } finally { await page.view.unmount(); }
});

it('a project\'s board: the same, and "Add column" keeps its own height', async () => {
  const store = await loadModule('/src/hooks/useBoardStore.js');
  const { Board } = await loadModule('/src/pages/Board.jsx');
  globalThis.localStorage = new MemoryStorage();
  localStorage.setItem(KEY, JSON.stringify({ boards: [project()], dataVersion: 2 }));
  store._resetBoardStoreForTest();
  store.subscribe(() => {});
  const page = await render(() => h(MemoryRouter, { initialEntries: ['/boards/p1'] },
    h(Routes, null, h(Route, { path: '/boards/:id', element: h(Board) }))), {});
  try {
    const columns = page.all().filter((el) => el.hasAttribute('data-column'));
    assert.equal(columns.length, 3);
    stretches(columns[0].parentNode, columns);
    const add = page.all().find((el) => el.getAttribute('aria-label') === 'Add column');
    assert.ok(tokens(add).includes('self-start'), `Add column: ${tokens(add).join(' ')}`);
  } finally {
    await page.view.unmount();
    store._resetBoardStoreForTest();
    delete globalThis.localStorage;
  }
});

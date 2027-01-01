// SWEEP: a column named with a sentence ("Waiting for the landlord to call back") was drawn whole wherever a row
// says its status: it hid the issue's name in the Timeline (over the days beside it, too), squeezed it in the
// Backlog and pushed the List's other columns off the screen; the Timeline's was drawn on a phone as well, its
// `hidden` outranked by the lozenge's own inline-flex. A status in a row is at most 10rem wide now.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setup, teardown, loadModule } from './harness.mjs';
import { MemoryStorage, render } from './100-r4-job-helpers.mjs';
import { KEY, col, project } from './104-r5-brd-helpers.mjs';

before(setup);
after(teardown);

const LONG = 'Waiting for the landlord to call back about it';
const tokens = (el) => (el.getAttribute('class') || '').split(/\s+/);
const widths = (el) => tokens(el).filter((t) => t.startsWith('max-w-'));

it('a status in a row is held to 10rem; the issue view\'s own button to its box', async () => {
  const { StatusMenu } = await loadModule('/src/components/tracker/Lozenge.jsx');
  for (const [size, want] of [['sm', 'max-w-[10rem]'], ['md', 'max-w-full']]) {
    const page = await render(StatusMenu, { value: 'c1', options: [{ id: 'c1', name: LONG, category: 'todo' }], onChange() {}, size });
    try {
      assert.deepEqual(widths(page.all().find((el) => el.tagName === 'BUTTON')), [want]);
    } finally { await page.view.unmount(); }
  }
});

it('the Timeline holds a long status to 10rem, whole in its title, and shows none below xl', async () => {
  const store = await loadModule('/src/hooks/useBoardStore.js');
  const { ProjectTimeline } = await loadModule('/src/pages/ProjectTimeline.jsx');
  globalThis.localStorage = new MemoryStorage();
  localStorage.setItem(KEY, JSON.stringify({ boards: [project({ columns: [col('c1', LONG), col('c2', 'Doing', 'inprogress')] })], dataVersion: 2 }));
  store._resetBoardStoreForTest();
  store.subscribe(() => {});
  const page = await render(() => h(MemoryRouter, { initialEntries: ['/boards/p1/timeline'] },
    h(Routes, null, h(Route, { path: '/boards/:id/timeline', element: h(ProjectTimeline) }))), {});
  try {
    const lozenge = page.all().find((el) => el.getAttribute('title') === LONG);
    assert.ok(lozenge, 'the whole name is in its title');
    assert.deepEqual(widths(lozenge), ['max-w-[10rem]']);
    assert.ok(tokens(lozenge).includes('max-xl:hidden'), tokens(lozenge).join(' '));
  } finally {
    await page.view.unmount();
    store._resetBoardStoreForTest();
    delete globalThis.localStorage;
  }
});

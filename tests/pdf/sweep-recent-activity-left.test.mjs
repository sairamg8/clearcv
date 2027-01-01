// SWEEP: in a project's Summary, Recent activity, an issue's name long enough for two lines was centred on them, as a
// button's text is, in a list that reads from the left. fake-dom has no layout: the class is pinned, on the real page.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setup, teardown, loadModule } from './harness.mjs';
import { MemoryStorage, render } from './100-r4-job-helpers.mjs';
import { KEY, issue, project } from './104-r5-brd-helpers.mjs';

before(setup);
after(teardown);

it('an issue named in Recent activity starts at the left', async () => {
  const store = await loadModule('/src/hooks/useBoardStore.js');
  const { ProjectSummary } = await loadModule('/src/pages/ProjectSummary.jsx');
  const now = Date.now();
  const made = { id: 'a1', at: now, kind: 'created', field: null, from: null, to: null };
  globalThis.localStorage = new MemoryStorage();
  localStorage.setItem(KEY, JSON.stringify({ boards: [project({ issues: [issue('i1', 1, 'Fix the tap', 'c1', { activity: [made], createdAt: now, updatedAt: now })] })], dataVersion: 2 }));
  store._resetBoardStoreForTest();
  store.subscribe(() => {});
  const page = await render(() => h(MemoryRouter, { initialEntries: ['/boards/p1/summary'] },
    h(Routes, null, h(Route, { path: '/boards/:id/summary', element: h(ProjectSummary) }))), {});
  try {
    const name = page.all().find((el) => el.tagName === 'BUTTON' && el.textContent === 'HOME-1: Fix the tap');
    assert.ok(name, 'the activity names the issue');
    assert.ok(name.getAttribute('class').split(/\s+/).includes('text-left'));
  } finally {
    await page.view.unmount();
    store._resetBoardStoreForTest();
    delete globalThis.localStorage;
  }
});

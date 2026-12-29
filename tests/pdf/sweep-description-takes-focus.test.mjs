// SWEEP: a click on an issue's description opened its editor with the focus on nothing: what was typed went nowhere,
// and an "m" in it opened the comment box and put the rest of the text there. The editor takes the focus as it opens.
// The real Board page and issue view over tests/pdf/fake-dom.mjs, with the kit's focus harness.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setup, teardown, loadModule } from './harness.mjs';
import { MemoryStorage, render } from './100-r4-job-helpers.mjs';
import { KEY, project } from './104-r5-brd-helpers.mjs';

let harness;
before(async () => {
  await setup();
  harness = await import('../unit/ui-dom-harness.mjs');
  harness.patchFakeDom();
});
after(teardown);

it('"Edit description" puts the focus in the editor', async () => {
  const store = await loadModule('/src/hooks/useBoardStore.js');
  const { Board } = await loadModule('/src/pages/Board.jsx');
  globalThis.localStorage = new MemoryStorage();
  localStorage.setItem(KEY, JSON.stringify({ boards: [project()], dataVersion: 2 }));
  store._resetBoardStoreForTest();
  store.subscribe(() => {});
  const page = await render(() => h(MemoryRouter, { initialEntries: ['/boards/p1?issue=HOME-1'] },
    h(Routes, null, h(Route, { path: '/boards/:id', element: h(Board) }))), {});
  const doc = page.view.document;
  const byLabel = (label) => [...harness.elements(doc.body)].find((el) => el.getAttribute('aria-label') === label);
  try {
    page.view.act(() => harness.reactProps(byLabel('Edit description')).onClick(harness.ev()));
    const editor = byLabel('Description');
    assert.equal(editor?.getAttribute('role'), 'textbox');
    assert.equal(doc.activeElement, editor);
  } finally {
    await page.view.unmount();
    store._resetBoardStoreForTest();
    delete globalThis.localStorage;
  }
});

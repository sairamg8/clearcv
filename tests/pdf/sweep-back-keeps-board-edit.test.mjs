// SWEEP: the browser's Back, which is how a phone closes the issue view, dropped what was typed in an issue's summary,
// story points or new checklist line, and in a field of Project settings: each was saved by a blur or Enter only, and
// a page taken away fires neither (the job page's fields already were: 671-job-page-edit-survives-back). Saved once
// as the field goes now, and nothing is written for one untouched, escaped or already saved. Real components.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, createElement as h } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setup, teardown, loadModule } from './harness.mjs';
import { MemoryStorage, render } from './100-r4-job-helpers.mjs';
import { KEY, project } from './104-r5-brd-helpers.mjs';

before(async () => {
  await setup();
  (await import('../unit/ui-dom-harness.mjs')).patchFakeDom();
});
after(teardown);

const FIELDS = {
  'an issue\'s summary': {
    file: '/src/components/ui/InlineEdit.jsx', name: 'InlineEdit', typed: 'Fix the tap today', saved: 'Fix the tap today',
    props: (writes) => ({ value: 'Fix the tap', label: 'Summary', onCommit: (v) => writes.push(v) }),
    open: (page) => page.fire(page.all().find((el) => page.props(el)?.onClick), 'onClick'),
  },
  'story points': {
    file: '/src/components/board/IssueFields.jsx', name: 'PointsInput', typed: '8', saved: 8,
    props: (writes) => ({ value: 3, onChange: (v) => writes.push(v) }),
  },
  'a new checklist line': {
    file: '/src/components/board/IssueChecklist.jsx', name: 'IssueChecklist', typed: 'Turn the water off', saved: 'Turn the water off',
    props: (writes) => ({ items: [], readNow: () => [], onChange: (list) => writes.push(list.at(-1).text) }),
  },
};

for (const [what, field] of Object.entries(FIELDS)) {
  describe(what, () => {
    async function written(steps) {
      const component = (await loadModule(field.file))[field.name];
      const writes = [];
      const page = await render(() => h(StrictMode, null, h(component, field.props(writes))), {});
      const input = () => page.all().find((el) => el.tagName === 'INPUT');
      try {
        field.open?.(page);
        steps({
          type: (value) => page.fire(input(), 'onChange', { target: { value } }),
          key: (key) => page.fire(input(), 'onKeyDown', { key }),
          writes,
        });
      } finally { await page.view.unmount(); }
      return writes;
    }

    it('typed and left with Back is saved, once', async () => {
      assert.deepEqual(await written((f) => { f.type(field.typed); assert.deepEqual(f.writes, []); }), [field.saved]);
    });

    it('saved with Enter is not saved again; escaped or untouched, nothing is', async () => {
      assert.deepEqual(await written((f) => { f.type(field.typed); f.key('Enter'); }), [field.saved]);
      assert.deepEqual(await written((f) => { f.type(field.typed); f.key('Escape'); }), []);
      assert.deepEqual(await written(() => {}), []);
    });
  });
}

it('Project settings: a name typed and left with Back is saved; a cleared WIP limit is not taken for a clear', async () => {
  const store = await loadModule('/src/hooks/useBoardStore.js');
  const { BoardSettings } = await loadModule('/src/pages/BoardSettings.jsx');
  globalThis.localStorage = new MemoryStorage();
  const board = project();
  board.columns[0] = { ...board.columns[0], wipLimit: 3 };
  localStorage.setItem(KEY, JSON.stringify({ boards: [board], dataVersion: 2 }));
  store._resetBoardStoreForTest();
  store.subscribe(() => {});
  try {
    const page = await render(() => h(MemoryRouter, { initialEntries: ['/boards/p1/settings'] },
      h(Routes, null, h(Route, { path: '/boards/:id/settings', element: h(BoardSettings) }))), {});
    const type = (label, value) => page.fire(page.all().find((el) => el.getAttribute('aria-label') === label), 'onChange', { target: { value } });
    type('Project name', 'House and garden');
    type('WIP limit', '');
    await page.view.unmount();
    const now = store.snapshot().boards.find((b) => b.id === 'p1');
    assert.equal(now.title, 'House and garden');
    assert.equal(now.columns[0].wipLimit, 3);
  } finally {
    store._resetBoardStoreForTest();
    delete globalThis.localStorage;
  }
});

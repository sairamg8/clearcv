// HUNT boards: a name typed in the board's "Add column" field was lost when the page was left with the browser's Back:
// the field saves as it is left or on Enter, and Back takes it off the page with neither. Every other field of the
// project pages already saves what was typed as its page goes (useCommitOnUnmount). Pinned: so does this one, once, and
// Escape or a blank name still adds nothing.
// The real board page and board store over fake-dom (tests/pdf/issue-view-page.mjs). Fictional data only.
// Run: node --test tests/pdf/hunt-boards-add-column-kept-on-back.test.mjs
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './harness.mjs';
import { useIssueViewPage, mountBoard, reactProps, ev } from './issue-view-page.mjs';

useIssueViewPage();

/** The project's column names after `steps` on its open "Add column" field, the page then left with Back. */
async function columnsAfter(steps) {
  const { snapshot, _resetBoardStoreForTest } = await loadModule('/src/hooks/useBoardStore.js');
  _resetBoardStoreForTest();
  const page = mountBoard('/boards/p1');
  const labelled = (tag, label) => page.all().find((el) => el.tagName === tag && el.getAttribute('aria-label') === label);
  const field = () => labelled('INPUT', 'Column name');
  const fire = (name, event) => page.view.act(() => reactProps(field())[name](ev(event)));
  try {
    await page.settle();
    page.click(labelled('BUTTON', 'Add column'));
    await page.settle();
    assert.ok(field(), 'the "+" opens the field');
    steps({ type: (value) => fire('onChange', { target: { value } }), key: (key) => fire('onKeyDown', { key }), blur: () => fire('onBlur') });
    await page.settle();
    page.back();
    await page.settle();
    assert.equal(page.path(), '/elsewhere', 'Back left the board');
    return snapshot().boards.find((b) => b.id === 'p1').columns.map((c) => c.title);
  } finally {
    await page.view.unmount();
  }
}

const BEFORE = ['To Do', 'Doing', 'Done'];

it('a column name typed and left with Back is added', async () => {
  assert.deepEqual(await columnsAfter((f) => f.type(' Waiting ')), [...BEFORE, 'Waiting'], 'before: the name was gone');
});

it('one added with Enter or by leaving the field is added once; Escape or a blank name adds nothing', async () => {
  assert.deepEqual(await columnsAfter((f) => { f.type('Waiting'); f.key('Enter'); }), [...BEFORE, 'Waiting']);
  assert.deepEqual(await columnsAfter((f) => { f.type('Waiting'); f.blur(); }), [...BEFORE, 'Waiting']);
  assert.deepEqual(await columnsAfter((f) => { f.type('Waiting'); f.key('Escape'); }), BEFORE);
  assert.deepEqual(await columnsAfter((f) => f.type('   ')), BEFORE);
  assert.deepEqual(await columnsAfter(() => {}), BEFORE);
});

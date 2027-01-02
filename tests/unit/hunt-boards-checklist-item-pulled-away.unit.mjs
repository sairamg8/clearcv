// A checklist item open for renaming goes when it was deleted on another device: the sync takes its row off the issue view,
// and the row's field saves what was typed in it as it goes. It saved over the list as it was last drawn: the deleted item
// came back, the item the other device had added was dropped and its tick was undone. It saves over the list as the store
// has it now, as adding and deleting an item do, so with the item gone there is nothing to rename and that list stays.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { kitLoader, patchFakeDom, mount, ev, reactProps, byAttr, byText, wait } from './ui-dom-harness.mjs';

let kit;
let IssueChecklist;
before(async () => {
  patchFakeDom();
  kit = await kitLoader();
  ({ IssueChecklist } = await kit.load('/src/components/board/IssueChecklist.jsx'));
});
after(() => kit?.close());

const item = (id, text, done = false) => ({ id, text, done });
const PAINT = item('a', 'Buy paint');
const BRUSHES = item('b', 'Buy brushes');
const TAPE = item('c', 'Buy tape');

/** The checklist over a store that holds PAINT and BRUSHES, the second open with "Buy two brushes" typed in it. */
function renaming() {
  const store = { list: [PAINT, BRUSHES] };
  const props = () => ({ items: store.list, readNow: () => store.list, onChange: (next) => { store.list = next; } });
  const view = mount(IssueChecklist, props());
  const field = () => byAttr(view.container, 'aria-label', 'Checklist item')[0];
  view.act(() => reactProps(byText(view.container, 'Buy brushes, edit Checklist item')).onClick(ev()));
  view.act(() => reactProps(field()).onChange(ev({ target: { value: 'Buy two brushes' } })));
  return {
    view,
    field,
    /** The list a sync brought: in the store first, then drawn. */
    async pull(list) { store.list = list; view.update(props()); await wait(0); },
    list: () => store.list.map((c) => `${c.done ? 'done' : 'open'}: ${c.text}`),
  };
}

it('the item being renamed was deleted on another device: that device\'s list stays as it is', async () => {
  const page = renaming();
  try {
    await page.pull([{ ...PAINT, done: true }, TAPE]);
    assert.equal(page.field(), undefined, 'its row is gone');
    assert.deepEqual(page.list(), ['done: Buy paint', 'open: Buy tape'], 'the older list was written back over it');
  } finally { await page.view.unmount(); }
});

it('control: an item that is still there is renamed in the newer list', async () => {
  const page = renaming();
  try {
    await page.pull([{ ...PAINT, done: true }, BRUSHES, TAPE]);
    page.view.act(() => reactProps(page.field()).onBlur(ev()));
    assert.deepEqual(page.list(), ['done: Buy paint', 'open: Buy two brushes', 'open: Buy tape']);
  } finally { await page.view.unmount(); }
});

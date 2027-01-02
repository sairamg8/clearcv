// HUNT boards: on the Backlog with a search or a filter on, a row dragged down onto the last row shown
// went to the foot of the whole backlog, under every issue the filter was hiding: the page read the row
// after it off the rows shown, found none, and took that for "at the end". With the filter cleared, the
// issue put second was last. It lands right after the row it was dropped on, as it does with no filter
// and as a card does on the Board.
// The real Backlog page and board store over tests/pdf/fake-dom.mjs (104-r5-brd-helpers.mjs).
// Run: node --test tests/pdf/hunt-boards-backlog-filtered-drop.test.mjs
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown } from './harness.mjs';
import { reactProps } from './fake-dom.mjs';
import { ev } from '../unit/ui-dom-harness.mjs';
import { boardNow, issue, load, mountBacklog, project } from './104-r5-brd-helpers.mjs';

before(async () => { await setup(); await load(); });
after(teardown);

const issues = () => [
  issue('i1', 1, 'Fix the garden gate', 'c1'),
  issue('i2', 2, 'Buy paint', 'c1'),
  issue('i3', 3, 'Water the garden', 'c1'),
  issue('i4', 4, 'Book the dentist', 'c1'),
  issue('i5', 5, 'Pay the bill', 'c1'),
];
const open = (mode) => mountBacklog(project({ mode, issues: issues(), nextNumber: 6 }));
const ranks = () => boardNow().issues.map((i) => i.id);

function search(page, value) {
  const input = page.byLabel('Search this project');
  assert.ok(input, 'the page has its search');
  page.view.act(() => reactProps(input).onChange(ev({ target: { value } })));
  const text = page.section('backlog').textContent;
  assert.match(text, /Fix the garden gate.*Water the garden/, 'both garden issues are shown');
  assert.doesNotMatch(text, /Buy paint|Book the dentist|Pay the bill/, 'the others are hidden');
}

/**
 * Row `id` dropped on row `on`, through the DndContext's onDragEnd as last drawn: read down from the
 * root's current tree, as the fibre kept on an element may still hold the handler from before the search.
 */
function drop(page, id, on) {
  const el = page.section('backlog');
  let fiber = el[Object.keys(el).find((k) => k.startsWith('__reactFiber$'))];
  while (fiber.return) fiber = fiber.return;
  const find = (from) => {
    for (let f = from; f; f = f.sibling) {
      if (typeof f.memoizedProps?.onDragEnd === 'function') return f.memoizedProps.onDragEnd;
      const inside = find(f.child);
      if (inside) return inside;
    }
    return null;
  };
  const onDragEnd = find(fiber.stateNode.current);
  assert.ok(onDragEnd, 'the backlog is inside a DndContext');
  page.view.act(() => onDragEnd({ active: { id }, over: { id: on, data: { current: { type: 'row', sprintId: null } } } }));
}

for (const mode of ['kanban', 'scrum']) {
  describe(`Backlog (${mode}): a row dropped on another while a search hides rows`, () => {
    it('dragged down onto the last row shown, it lands right after that row, not under every hidden one', async () => {
      const page = open(mode);
      try {
        search(page, 'garden');
        drop(page, 'i1', 'i3');
        assert.deepEqual(ranks(), ['i2', 'i3', 'i1', 'i4', 'i5']);
      } finally { await page.close(); }
    });

    it('control: the same drop with no search, and a drag up with one, land beside the row dropped on', async () => {
      const plain = open(mode);
      try {
        drop(plain, 'i1', 'i3');
        assert.deepEqual(ranks(), ['i2', 'i3', 'i1', 'i4', 'i5']);
      } finally { await plain.close(); }
      const page = open(mode);
      try {
        search(page, 'garden');
        drop(page, 'i3', 'i1');
        assert.deepEqual(ranks(), ['i3', 'i1', 'i2', 'i4', 'i5']);
      } finally { await page.close(); }
    });
  });
}

// HUNT boards: "Add checklist item" in the issue view worked once. It opens the checklist with the cursor in its
// "Add an item" field; pressed again after a click elsewhere it did nothing at all, and under a long description the
// field was not even in sight. Pinned: every press takes the cursor to the field, and an item typed there is added once.
// The real board page, issue view and store over fake-dom (tests/pdf/issue-view-page.mjs). Fictional data only.
// Run: node --test tests/pdf/hunt-boards-add-checklist-item-again.test.mjs
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { useIssueViewPage, mountBoard, issueNow, reactProps, ev } from './issue-view-page.mjs';

useIssueViewPage();

const FIELD = 'Add a checklist item';
const focused = (page) => page.view.document.activeElement?.getAttribute('aria-label') ?? null;

/** "Add checklist item" pressed as a browser does it: the field the cursor was in is left for the button first. */
async function press(page) {
  if (focused(page) === FIELD) page.view.act(() => reactProps(page.byLabel(FIELD)).onBlur(ev()));
  const button = page.button('Add checklist item');
  page.view.act(() => button.focus());
  page.click(button);
  await page.settle();
}

it('"Add checklist item" pressed again takes the cursor back to its field', async () => {
  const page = mountBoard('/boards/p1?issue=HOME-2');
  try {
    await page.settle();
    await press(page);
    assert.equal(focused(page), FIELD, 'the first press opens the checklist, ready to type');
    page.view.act(() => page.byLabel('Close').focus());
    assert.equal(focused(page), 'Close');
    await press(page);
    assert.equal(focused(page), FIELD, 'before: the second press did nothing');
  } finally {
    await page.view.unmount();
  }
});

it('an item typed before the button is pressed again is added once', async () => {
  const page = mountBoard('/boards/p1?issue=HOME-2');
  try {
    await page.settle();
    await press(page);
    page.view.act(() => reactProps(page.byLabel(FIELD)).onChange(ev({ target: { value: 'Sand it' } })));
    await press(page);
    assert.deepEqual(issueNow('i2').checklist.map((c) => c.text), ['Sand it']);
    assert.equal(reactProps(page.byLabel(FIELD)).value, '');
  } finally {
    await page.view.unmount();
  }
});

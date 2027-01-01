// HUNT boards: an issue's summary opened with a click and left with nothing typed wrote its old text back
// over a newer one that had come in meanwhile (the cloud copy of the project, read after the page opened,
// renamed on another device). The field copied the summary as it opened, and on leaving it was compared with
// the summary of now: they differed, so the old one was saved as if typed. The same when the browser's Back
// took the view away. An issue's Description had this too, and keeps the newer text
// (106-r5-hunt7-description-close-keeps-newer). A sprint's name and a checklist item use the same field.
// The outside change is made through the store's actions, as another device's sync lands one.
// Run: node --test tests/pdf/hunt-boards-untouched-summary-keeps-newer.test.mjs
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { useIssueViewPage, mountBoard, issueNow, boardActions, reactProps, ev } from './issue-view-page.mjs';

useIssueViewPage();

const field = (page) => page.all(page.dialog()).find((el) => el.tagName === 'INPUT' && el.getAttribute('aria-label') === 'Summary');

/** The issue view of HOME-2 with its summary's field open; `typed` goes in it, then the newer summary comes in. */
async function openedThenRenamedElsewhere(typed) {
  const page = mountBoard('/boards/p1?issue=HOME-2');
  page.click(page.button('Paint the fence, edit Summary'));
  await page.settle();
  assert.equal(reactProps(field(page)).value, 'Paint the fence', 'the summary turned into a field');
  if (typed) page.view.act(() => reactProps(field(page)).onChange(ev({ target: { value: typed } })));
  page.view.act(() => { boardActions().updateIssue('p1', 'i2', { title: 'Paint the fence green' }); });
  await page.settle();
  assert.equal(issueNow('i2').title, 'Paint the fence green');
  return page;
}

it('left with nothing typed, the summary\'s field keeps the newer summary', async () => {
  const page = await openedThenRenamedElsewhere();
  try {
    if (field(page)) page.view.act(() => reactProps(field(page)).onBlur(ev()));
    await page.settle();
    assert.equal(issueNow('i2').title, 'Paint the fence green', 'the untouched field wrote the old summary back');
  } finally { await page.view.unmount(); }
});

it('the same when Back takes the view away over the open field', async () => {
  const page = await openedThenRenamedElsewhere();
  try {
    page.back();
    await page.settle();
    assert.equal(page.path(), '/elsewhere', 'Back left the board');
    assert.equal(issueNow('i2').title, 'Paint the fence green', 'the untouched field wrote the old summary back');
  } finally { await page.view.unmount(); }
});

it('control: a summary that was typed is saved, over the newer one, when the field is left', async () => {
  const page = await openedThenRenamedElsewhere('Paint both sides');
  try {
    page.view.act(() => reactProps(field(page)).onBlur(ev()));
    await page.settle();
    assert.equal(issueNow('i2').title, 'Paint both sides');
  } finally { await page.view.unmount(); }
});

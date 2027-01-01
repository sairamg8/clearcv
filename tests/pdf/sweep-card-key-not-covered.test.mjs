// SWEEP: a board card with a late date, a checklist, comments and points had its key (LIFE-121) under the date
// pill: the footer was one line, and its right half (flex-1, so of no width of its own) ran over its left. It
// wraps now, and the right half counts as wide as what it holds. fake-dom has no layout: the classes are pinned.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { dayFromToday, render } from './100-r4-job-helpers.mjs';

before(setup);
after(teardown);

const tokens = (el) => (el.getAttribute('class') || '').split(/\s+/);

it('a card\'s footer wraps instead of drawing the date over the key', async () => {
  const { IssueCardView } = await loadModule('/src/components/board/IssueCard.jsx');
  const card = {
    id: 'i1', title: 'Call the electrician', type: 'task', priority: 'high', due: dayFromToday(-12), estimate: 13,
    checklist: [{ id: 'k', text: 'Find the number', done: false }], comments: [{ id: 'c', text: 'Rang twice' }],
  };
  const page = await render(IssueCardView, { card, issueKey: 'LIFE-121' });
  try {
    const key = page.all().find((el) => el.tagName === 'SPAN' && el.textContent === 'LIFE-121');
    const footer = key.parentNode;
    const facts = footer.childNodes[footer.childNodes.length - 1];
    assert.match(facts.textContent, /12d overdue/);
    assert.ok(tokens(footer).includes('flex-wrap'), `the footer: ${tokens(footer).join(' ')}`);
    assert.ok(!tokens(facts).includes('flex-1'), `its right half has a width of its own: ${tokens(facts).join(' ')}`);
  } finally { await page.view.unmount(); }
});

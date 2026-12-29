// SWEEP: in the Backlog a long epic name took the whole row and the issue's own summary was gone; on a phone it
// showed too, where the row has no room for it. The lozenge carried `max-w-full` and `inline-flex` of its own, and
// Tailwind writes those after the row's `max-w-[10rem]` and `hidden`, so both did nothing (cx does not merge). A
// caller's width is now the only one, and the row hides it with max-sm:hidden. Labels had the same rule.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { render } from './100-r4-job-helpers.mjs';
import { issue, load, mountBacklog, project } from './104-r5-brd-helpers.mjs';

before(async () => { await setup(); await load(); });
after(teardown);

const tokens = (el) => (el.getAttribute('class') || '').split(/\s+/);
const widths = (el) => tokens(el).filter((t) => t.startsWith('max-w-'));

it('a backlog row holds the epic\'s name to 10rem, and hides it on a phone', async () => {
  const epic = 'Renovate the kitchen and the bathroom before the summer';
  const page = mountBacklog(project({ issues: [issue('e1', 1, epic, 'c1', { type: 'epic' }), issue('i2', 2, 'Buy tiles', 'c1', { epicId: 'e1' })] }));
  try {
    const lozenge = page.all().find((el) => el.getAttribute('title') === `Epic: ${epic}`);
    assert.deepEqual(widths(lozenge), ['max-w-[10rem]']);
    assert.ok(tokens(lozenge).includes('max-sm:hidden'), tokens(lozenge).join(' '));
  } finally { await page.close(); }
});

it('an epic and a label keep to the width given, and to their box when none is', async () => {
  const { EpicLozenge, LabelPill } = await loadModule('/src/components/board/IssueFields.jsx');
  for (const [component, props] of [[EpicLozenge, { title: 'Kitchen' }], [LabelPill, { label: { name: 'Home', color: '#22a06b' } }]]) {
    for (const [className, want] of [['max-w-[6rem]', 'max-w-[6rem]'], [undefined, 'max-w-full']]) {
      const page = await render(component, { ...props, className });
      try {
        assert.deepEqual(widths(page.view.container.childNodes[0]), [want]);
      } finally { await page.view.unmount(); }
    }
  }
});

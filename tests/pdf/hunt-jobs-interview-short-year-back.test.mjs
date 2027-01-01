// A year typed in two digits in an interview's date ('26', which the browser's date box reports as the year 26) is read
// as 2026 once the box is left. Left with the browser's Back, the box still being typed in, the interview was saved
// without its date: as the page goes the form saves itself first, and only after it does the date box hand on the day it
// has read, to a form that is gone. The Overview's Deadline box keeps such a day on Back (src/components/job/Field.jsx).
// On the real Interviews card (tests/pdf/fake-dom.mjs, loaded through Vite). Fictional data only.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { render } from './100-r4-job-helpers.mjs';

let dom;
before(async () => {
  await setup();
  dom = await import('./fake-dom.mjs');
  const { patchFakeDom } = await import('../unit/ui-dom-harness.mjs');
  patchFakeDom();
});
after(teardown);

/** The date and kind of every interview written for a new HR Round whose date box reported `days`, left with Back. */
async function leftWithBack(...days) {
  const { Interviews } = await loadModule('/src/components/job/Interviews.jsx');
  const saved = [];
  const page = await render(Interviews, { interviews: [], onChange: (list) => saved.push(...list) });
  try {
    const box = (label) => {
      const name = page.all().find((el) => el.tagName === 'LABEL' && el.textContent === label);
      return page.all().find((el) => el.getAttribute('id') === dom.reactProps(name).htmlFor);
    };
    page.fire(page.all().find((el) => el.tagName === 'BUTTON' && el.textContent.trim() === 'Add interview'), 'onClick');
    page.fire(box('Kind'), 'onChange', { target: { value: 'HR Round' } });
    for (const value of days) page.fire(box('Date'), 'onChange', { target: { value } });
  } finally {
    await page.view.unmount();
  }
  return saved.map((iv) => [iv.date, iv.kind]);
}

it('an interview left with Back, its year typed in two digits, is saved with its date', async () => {
  assert.deepEqual(await leftWithBack('0002-10-15', '0026-10-15'), [['2026-10-15', 'HR Round']], 'before: saved with no date');
});

it('one whose year was typed out is saved with its date, and one with a year half typed without', async () => {
  assert.deepEqual(await leftWithBack('0002-10-15', '0020-10-15', '0202-10-15', '2026-10-15'), [['2026-10-15', 'HR Round']]);
  assert.deepEqual(await leftWithBack('0002-10-15'), [['', 'HR Round']]);
});

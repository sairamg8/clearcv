// An interview opened with its pencil, to read its notes say, and closed with Save, nothing changed in it, was written
// over itself: the job's "last updated" time became now. The job went to the top of the List's first order, read as
// updated just now, and a backup made before it counted as older. Everywhere else an edit that changes nothing is no edit
// (tests/unit/job-edits.unit.mjs), and this same form left open as the page goes writes nothing either.
// On the real job page and job store (tests/pdf/fake-dom.mjs, loaded through Vite). Fictional data only.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { setup, teardown, loadModule } from './harness.mjs';
import { acme, atRoute, dayFromToday, storedJobs } from './100-r4-job-helpers.mjs';

let dom;
before(async () => {
  await setup();
  dom = await import('./fake-dom.mjs');
  const { patchFakeDom } = await import('../unit/ui-dom-harness.mjs');
  patchFakeDom();
});
after(teardown);

const PANEL = { id: 'iv-panel', date: dayFromToday(5), time: '14:30', kind: 'HR Round', notes: 'Bring the portfolio' };

/** The stored job before and after its interview is opened on the Overview, its time set to `time` if given, and saved. */
async function savedInterview(time) {
  const { JobDetail } = await loadModule('/src/pages/JobDetail.jsx');
  const { ToastProvider } = await loadModule('/src/components/ui/index.js');
  const page = await atRoute('/jobs/a', { '/jobs/:id': h(ToastProvider, null, h(JobDetail, { store: { appState: { resumes: [] } } })) },
    [{ ...acme, status: 'interview', interviews: [PANEL] }]);
  try {
    const all = () => [...dom.elements(page.view.document.body)];
    const form = () => all().find((el) => el.tagName === 'FORM');
    page.fire(all().find((el) => el.tagName === 'BUTTON' && el.textContent.trim() === 'Overview'), 'onClick');
    page.fire(all().find((el) => el.tagName === 'BUTTON' && el.getAttribute('aria-label') === 'Edit interview'), 'onClick');
    if (time) {
      const label = all().find((el) => el.tagName === 'LABEL' && el.textContent === 'Time');
      page.fire(all().find((el) => el.getAttribute('id') === dom.reactProps(label).htmlFor), 'onChange', { target: { value: time } });
    }
    const [asOpened] = storedJobs();
    page.fire(form(), 'onSubmit');
    assert.equal(form(), undefined, 'the form closed');
    return [asOpened, storedJobs()[0]];
  } finally {
    await page.view.unmount();
    delete globalThis.localStorage;
  }
}

it('Save on an interview left as it was writes nothing: the job keeps its last-updated time', async () => {
  const [asOpened, saved] = await savedInterview();
  assert.equal(saved.updatedAt, asOpened.updatedAt, 'before: now, so the job was first in the List');
  assert.deepEqual(saved, asOpened);
});

it('Save on an interview that was changed saves the change, and the job is updated now', async () => {
  const [asOpened, saved] = await savedInterview('16:00');
  assert.deepEqual(saved.interviews, [{ ...PANEL, time: '16:00' }]);
  assert.ok(saved.updatedAt > asOpened.updatedAt);
});

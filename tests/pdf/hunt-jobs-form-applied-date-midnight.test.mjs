// A new job's form fills in the applied date itself and the date follows the status: none for Saved, which has not been
// applied to yet (J-10). The form knew its own date from one the user chose by comparing it with today. With the form
// opened before midnight and the status picked after it, the date it had filled in passed for the user's: the Saved job
// read "Applied Dec 31", and that day stayed as its applied date once it was really applied to.
// On the real JobForm and job store (tests/pdf/fake-dom.mjs, loaded through Vite), the clock moved over midnight.
// Fictional data only.
import { before, after, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { setup, teardown, loadModule } from './harness.mjs';
import { atRoute, storedJobs } from './100-r4-job-helpers.mjs';

before(setup);
after(teardown);

const MINUTE = 60 * 1000;

/** The status and applied date of the job added by a form opened at 23:58 on 31 December, after `steps` on it. */
async function added(steps) {
  const { JobForm } = await loadModule('/src/pages/JobForm.jsx');
  mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 31, 23, 58).getTime() });
  let page;
  try {
    page = await atRoute('/jobs/new', {
      '/jobs/new': h(JobForm, { store: { appState: { resumes: [] } } }),
      '/jobs/:id': h('p', null, 'DETAIL'),
    }, []);
    const box = (name) => page.all().find((el) => ['INPUT', 'SELECT'].includes(el.tagName) && (el.getAttribute('id') || '').endsWith(name));
    const set = (name, value) => page.fire(box(name), 'onChange', { target: { value } });
    assert.equal(page.props(box('appliedDate')).value, '2026-12-31', 'filled in by the form');
    set('company', 'Acme');
    steps(set);
    page.fire(page.all().find((el) => el.tagName === 'FORM'), 'onSubmit');
    const [job] = storedJobs();
    return [job.status, job.appliedDate];
  } finally {
    await page?.view.unmount();
    mock.timers.reset();
    delete globalThis.localStorage;
  }
}

it('Saved picked after midnight takes the applied date the form filled in before it away', async () => {
  const job = await added((set) => {
    mock.timers.tick(4 * MINUTE);
    set('status', 'saved');
  });
  assert.deepEqual(job, ['saved', ''], 'before: a Saved job applied to on 2026-12-31');
});

it('picked before midnight it does so too, and a date the user chose stays, after midnight as well', async () => {
  assert.deepEqual(await added((set) => set('status', 'saved')), ['saved', '']);
  assert.deepEqual(await added((set) => {
    set('appliedDate', '2026-12-20');
    mock.timers.tick(4 * MINUTE);
    set('status', 'saved');
  }), ['saved', '2026-12-20']);
});

// A year typed in two digits in a date of the job form ('26', which the browser's date box reports as the year 26) is read
// as 2026 once the box is left. Left with the browser's Back, the box still being typed in, the form did not know of the
// day: it asked nothing, kept no draft, and the day was gone. It is in the form's draft now, and the form opens with it the
// next time ("Restored your unsaved changes"). The Overview's Deadline box and an interview's date keep such a day as well.
// On the real form in the app's kind of router (tests/pdf/fake-dom.mjs, loaded through Vite). Fictional data only.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';

before(setup);
after(teardown);

const DRAFT = 'jobform:o';
const orbit = {
  id: 'o', company: 'Orbit Labs', role: 'Engineer', status: 'applied', appliedDate: '2026-09-01', notes: '',
  todos: [], statusHistory: [{ status: 'applied', changedAt: 1 }], createdAt: 1, updatedAt: 1,
};
function storage(items = {}) {
  const map = new Map(Object.entries(items));
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

/** The edit form of `orbit`, opened from the tracker; "Discard your changes?" is answered with Discard. */
async function openForm(session) {
  const dom = await import('./fake-dom.mjs');
  const { createElement: h } = await import('react');
  const { createMemoryRouter, RouterProvider, Routes, Route } = await import('react-router-dom');
  const { JobForm } = await loadModule('/src/pages/JobForm.jsx');
  const { _resetJobStoreForTest } = await loadModule('/src/hooks/useJobStore.js');
  globalThis.localStorage = storage({ cpwtcv_jobs_v1: JSON.stringify({ jobs: [orbit], dataVersion: 2 }) });
  globalThis.sessionStorage = session;
  _resetJobStoreForTest();
  const store = { appState: { resumes: [] } };
  const routes = () => h(Routes, null,
    h(Route, { path: '/jobs', element: h('p', null, 'TRACKER') }),
    h(Route, { path: '/jobs/:id/edit', element: h(JobForm, { store }) }));
  const router = createMemoryRouter([{ path: '*', element: h(routes) }], { initialEntries: ['/jobs', '/jobs/o/edit'], initialIndex: 1 });
  const view = dom.mount(() => h(RouterProvider, { router }));
  const asked = [];
  view.window.confirm = (text) => { asked.push(text); return true; };
  const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => { setImmediate(r); }); };
  await settle(); // the guard registers in effects
  const box = (id) => [...dom.elements(view.container)].find((el) => el.tagName === 'INPUT' && (el.getAttribute('id') || '').endsWith(id));
  return {
    asked,
    text: () => view.container.textContent,
    value: (id) => dom.reactProps(box(id)).value,
    /** What the box reports, one value after the other; it is not left. */
    type(id, ...values) { for (const value of values) view.act(() => dom.reactProps(box(id)).onChange({ target: { value } })); },
    /** The browser's Back. */
    async back() {
      view.act(() => { router.navigate(-1); });
      await settle();
      assert.match(view.container.textContent, /TRACKER/, 'Back left the form');
    },
    async close() { await view.unmount(); delete globalThis.localStorage; delete globalThis.sessionStorage; },
  };
}
/** Opens the form, types, and leaves with Back: { asked, draft } — the questions asked and the draft kept (null: none). */
async function leftWithBack(session, type) {
  const form = await openForm(session);
  try {
    type(form);
    await form.back();
    const kept = session.getItem(DRAFT);
    return { asked: form.asked.length, draft: kept && JSON.parse(kept) };
  } finally { await form.close(); }
}

it('a deadline left with Back, its year typed in two digits, is in the draft the form opens with', async () => {
  const session = storage();
  const { draft } = await leftWithBack(session, (form) => form.type('deadline', '0002-10-15', '0026-10-15'));
  assert.deepEqual(draft, { deadline: '2026-10-15' }, 'the day typed is gone');
  const again = await openForm(session);
  try {
    assert.equal(again.value('deadline'), '2026-10-15');
    assert.match(again.text(), /Restored your unsaved changes/);
  } finally { await again.close(); }
});

it('control: a year half typed is no day, and leaves no draft', async () => {
  assert.deepEqual(await leftWithBack(storage(), (form) => form.type('deadline', '0002-10-15')), { asked: 0, draft: null });
});

it('control: changes discarded as the form asks stay discarded, with such a day still in its box', async () => {
  const left = await leftWithBack(storage(), (form) => { form.type('role', 'Principal Engineer'); form.type('deadline', '0002-10-15', '0026-10-15'); });
  assert.deepEqual(left, { asked: 1, draft: null });
});

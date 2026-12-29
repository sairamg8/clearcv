// SWEEP: in the Job Tracker's List a long company, role, place or résumé name (a pasted line, a long word)
// stretched its column until every other one was off the screen, and its row to half the window. Each is cut at a
// width of its own by a block inside the cell, whole in its title; the salary and the contact already were
// (664-job-list-salary-truncates). fake-dom has no layout: the classes are pinned, on the real ListView.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { acme, render } from './100-r4-job-helpers.mjs';

before(setup);
after(teardown);

const tokens = (el) => (el?.getAttribute('class') || '').split(/\s+/);
const LONG = 'Donaudampfschifffahrts'.repeat(12);

it('a long company, role, place and résumé name are held to a width, whole in their titles', async () => {
  const { ListView } = await loadModule('/src/components/job/ListView.jsx');
  const text = { company: `${LONG}c`, role: `${LONG}r`, location: `${LONG}l` };
  const resumes = [{ id: 'r1', name: `${LONG}n` }];
  const page = await render(ListView, { jobs: [{ ...acme, ...text, resumeId: 'r1' }], resumes, onNavigate() {}, onDelete() {} });
  try {
    for (const value of [...Object.values(text), resumes[0].name]) {
      const holders = page.all().filter((el) => el.textContent === value);
      const cut = holders.find((el) => tokens(el).some((t) => t.startsWith('max-w-')));
      assert.ok(cut, `${value.at(-1)}: something in its cell has a max width`);
      assert.ok(tokens(cut).includes('truncate') || (tokens(cut).includes('line-clamp-4') && tokens(cut).includes('break-words')), tokens(cut).join(' '));
      assert.ok(holders.some((el) => el.getAttribute('title') === value), `${value.at(-1)}: the whole text on hover`);
    }
  } finally { await page.view.unmount(); }
});

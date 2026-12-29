// SWEEP-06: ATS Professional printed its dates and places at the right margin, as every look does. pdfminer, which many
// résumé parsers read a PDF with, took those of short jobs for a column of their own and read them after the last
// job (R3-004); and "Name · Page 2" landed inside the bullet that crosses the page. Its dates now follow the title and
// the place its employer ("Engineer | Jan 2020 – Present"), and it has no page line. Design → Dates offers the same to
// every look; the others keep the right margin until it is picked. The application copies keep the layout the live
// portal trials proved (docs/ats/live-portal-results.md).
import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, experience, section, loadModule, render, read, allItems, renderDocx } from './harness.mjs';

before(setup);
after(teardown);

const JOBS = [
  { role: 'Senior Engineer', company: 'Halcyon Payments', location: 'San Francisco, CA', startDate: 'Mar 2021', endDate: '', current: true, description: '<ul><li>Cut cost.</li></ul>' },
  { role: 'Developer', company: 'Quill Works', location: 'Portland, OR', startDate: 'Jul 2015', endDate: 'Feb 2021', description: '<ul><li>Built it.</li></ul>' },
];
const cv = (settings = {}, jobs = JOBS) => resume({ template: 'classic', personal: { name: 'Jordan Whitfield' }, settings, sections: [experience(jobs), section('education', [{ institution: 'University of Oregon', degree: 'BSc', startDate: 'Sep 2011', endDate: 'Jun 2015' }])] });
/** The gap between the end of `left` and the start of `right` where they share a line, pt; null where they do not. */
function gap(pages, left, right) {
  const items = allItems(pages);
  const a = items.find((t) => t.str.includes(left));
  const b = items.find((t) => t.str.includes(right));
  return a && b && Math.abs(a.y - b.y) < 2 ? b.x - (a.x + a.w) : null;
}

it('ATS Professional sets dates and places beside what they belong to; other looks at the right margin unless asked', async () => {
  const { withTemplate } = await loadModule('/src/utils/templateSwitch.js');
  const pro = withTemplate(cv(), 'classic', 'ats-professional');
  for (const [name, r, beside] of [
    ['ATS Professional', pro, true],
    ['Classic', cv(), false],
    ['Classic, beside', cv({ datePlacement: 'beside' }), true],
    ['ATS Professional, right', { ...pro, settings: { ...pro.settings, datePlacement: 'right' } }, false],
  ]) {
    const pages = await read(await render(r));
    const title = name.startsWith('ATS') ? 'Senior Engineer' : 'Halcyon Payments';
    const g = gap(pages, title, 'Mar 2021');
    assert.ok(g !== null && (beside ? g < 14 : g > 100), `${name}: the date is ${g} pt from the title`);
  }
});

it('Word prints the same: a bar where the PDF has one, no tab', async () => {
  const { withTemplate } = await loadModule('/src/utils/templateSwitch.js');
  const word = await renderDocx(withTemplate(cv(), 'classic', 'ats-professional'));
  assert.match(word.texts.join(''), /Senior Engineer \| Mar 2021 – Present/);
});

it('no page line inside a job that crosses the page', async () => {
  const { withTemplate } = await loadModule('/src/utils/templateSwitch.js');
  const long = JOBS.map((j) => ({ ...j, description: `<ul>${'<li>Delivered a programme on time and under budget.</li>'.repeat(40)}</ul>` }));
  const pages = await read(await render(withTemplate(cv({}, long), 'classic', 'ats-professional')));
  assert.ok(pages.length > 1);
  assert.ok(pages.every((p) => !/Page \d/.test(p.text)));
});

it('the application copies keep the dates at the right margin', async () => {
  const { applicationCopy } = await loadModule('/src/utils/applicationCopy.js');
  const pages = await read(await render(applicationCopy(cv(), { workday: true })));
  assert.ok(gap(pages, 'Halcyon Payments', 'Mar 2021') > 100);
});

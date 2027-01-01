// A bar or a dash typed with several blanks on each side ("Acme Corp   |   Jan 2021 – Present", "Jan 2018  –  Mar 2020")
// had the blanks read as columns, so the separator became a field of its own: the job's role was "|" and the real one went
// to its description, the email line left a "|" in "Additional Information", and a range lost its end, which became the
// job's location ("– Mar 2020"). With one blank on each side all of it reads right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const read = (text) => {
  const r = resumeFromText(text);
  return { r, of: (type) => r.sections.filter((s) => s.type === type).flatMap((s) => s.items) };
};
const job = (j) => [j.company, j.role, j.location, j.startDate, j.current ? 'Present' : j.endDate];

const barred = (bar) => read(`Casey Example
casey@example.com${bar}(503) 555-0142

EXPERIENCE
Acme Corp${bar}Jan 2021 – Present
Software Engineer
- Built the billing service.`);
const barsRight = ({ r, of }) => {
  assert.deepEqual([r.personal.email, r.personal.phone], ['casey@example.com', '(503) 555-0142']);
  assert.deepEqual(r.sections.map((s) => s.title), ['Experience'], 'a bar is nothing to keep in "Additional Information"');
  assert.deepEqual(of('experience').map(job), [['Acme Corp', 'Software Engineer', '', 'Jan 2021', 'Present']]);
  assert.equal(of('experience')[0].description, '<ul><li>Built the billing service.</li></ul>');
};

const ranged = (dash) => read(`Casey Example\ncasey@example.com\n\nEXPERIENCE\nWeb Developer, Globex\nJan 2018${dash}Mar 2020\n- Built the shop.`).of('experience').map(job);
const RANGE = [['Globex', 'Web Developer', '', 'Jan 2018', 'Mar 2020']];

test('a bar with blanks around it parts two fields and is none itself', () => {
  barsRight(barred('   |   '));
});

test('a range with blanks around its dash keeps its end', () => {
  assert.deepEqual(ranged('  –  '), RANGE);
  assert.deepEqual(ranged('   -   '), RANGE);
});

test('one blank around the bar and the dash reads as it did', () => {
  barsRight(barred(' | '));
  assert.deepEqual(ranged(' – '), RANGE);
});

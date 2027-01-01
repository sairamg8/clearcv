// "Reporting Manager: Pat Example" names whom the job reported to. Under an employer that names no title it was read as
// the title, like "Senior Consultant: Financial Services", because "manager" is a job title's word.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const only = (text) => {
  const items = resumeFromText(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${text}\n• Led a team of four.`)
    .sections.filter((s) => s.type === 'experience').flatMap((s) => s.items);
  assert.equal(items.length, 1);
  return [items[0].company, items[0].role, items[0].startDate, items[0].description];
};
const LIST = '<ul><li>Led a team of four.</li></ul>';

test('the manager a job reported to is its text, no title', () => {
  for (const label of ['Reporting Manager', 'Line Manager', 'Immediate Supervisor']) {
    assert.deepEqual(only(`Acme Corp\tJan 2019 – Present\n${label}: Pat Example`), ['Acme Corp', '', 'Jan 2019', `<p>${label}: Pat Example</p>${LIST}`]);
  }
});

test('so it is between the employer and its dates, where the title beside it stays one', () => {
  assert.deepEqual(only('Acme Corp\nReporting Manager: Pat Example\nJan 2019 – Present'), ['Acme Corp', '', 'Jan 2019', `<p>Reporting Manager: Pat Example</p>${LIST}`]);
  assert.deepEqual(only('Acme Corp\nInternship\nReporting Manager: Pat Example\nJan 2019 – Present'), ['Acme Corp', 'Internship', 'Jan 2019', `<p>Reporting Manager: Pat Example</p>${LIST}`]);
});

test('under a job that has its title it is the text it was, and a title with a colon is the title', () => {
  assert.deepEqual(only('Software Engineer, Acme Corp\tJan 2019 – Present\nReporting Manager: Pat Example'), ['Acme Corp', 'Software Engineer', 'Jan 2019', `<p>Reporting Manager: Pat Example</p>${LIST}`]);
  assert.deepEqual(only('Acme Corp\tJan 2019 – Present\nProject Manager: Payments'), ['Acme Corp', 'Project Manager: Payments', 'Jan 2019', LIST]);
});

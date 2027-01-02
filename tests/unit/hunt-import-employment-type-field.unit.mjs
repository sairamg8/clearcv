// An employment type is text of its job, but only where the dates stood alone on their line. Where the job's title shares
// the line with its dates, the usual Word and PDF layout, "Full-time" was put right under that line and read as its second
// field: "Acme Corp | Full-time" over "Software Engineer ⇥ Jan 2021 – Present" gave the employer "Full-time" (Acme Corp in
// the description), and "Senior Engineer | Contract" over "Acme Corp ⇥ …" the job title "Contract".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const only = (job) => {
  const items = resumeFromText(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${job}\n• Built the billing service.`)
    .sections.filter((s) => s.type === 'experience').flatMap((s) => s.items);
  assert.equal(items.length, 1);
  return items[0];
};
const fields = (j) => [j.company, j.role, j.startDate, j.current];
const withType = (job, want, type) => {
  const j = only(job);
  assert.deepEqual(fields(j), want);
  assert.equal(j.description, `<p>${type}</p><ul><li>Built the billing service.</li></ul>`);
};

test('the type beside the employer, over the title and its dates, is no employer', () => {
  withType('Acme Corp | Full-time\nSoftware Engineer\tJan 2021 – Present', ['Acme Corp', 'Software Engineer', 'Jan 2021', true], 'Full-time');
});

test('the type beside the title, over the employer and its dates, is no title', () => {
  withType('Senior Engineer | Contract\nAcme Corp\tJan 2021 – Present', ['Acme Corp', 'Senior Engineer', 'Jan 2021', true], 'Contract');
});

test('the type under the line with the title, the employer and the dates is no employer', () => {
  withType('Software Engineer, Acme Corp\tJan 2021 – Present\nFull-time', ['Acme Corp', 'Software Engineer', 'Jan 2021', true], 'Full-time');
});

test('dates alone on their line, and a job with no type, read as they did', () => {
  withType('Acme Corp · Full-time\nSoftware Engineer\nJan 2021 – Present', ['Acme Corp', 'Software Engineer', 'Jan 2021', true], 'Full-time');
  assert.deepEqual(fields(only('Acme Corp\nSoftware Engineer\tJan 2021 – Present')), ['Acme Corp', 'Software Engineer', 'Jan 2021', true]);
  assert.deepEqual(fields(only('Senior Engineer\nAcme Corp\tJan 2021 – Present')), ['Acme Corp', 'Senior Engineer', 'Jan 2021', true]);
});

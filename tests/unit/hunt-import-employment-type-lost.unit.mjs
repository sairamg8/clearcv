// An employment type at the end of a job's line ("Acme Corp | Jan 2021 – Present | Full-time") is set aside until the
// job's dated line, but only dates set off with a tab were seen as dates. With bars, as in most text files, the type was
// never put back: the next job's type took its place and the first was gone from the résumé, against the import's rule
// that nothing is lost; the last one ended up after the last job's list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const jobsOf = (text) => resumeFromText(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${text}`)
  .sections.filter((s) => s.type === 'experience').flatMap((s) => s.items);
const eachKeepsItsType = (text) => {
  const jobs = jobsOf(text);
  assert.deepEqual(jobs.map((j) => [j.company, j.role, j.startDate, j.current ? 'Present' : j.endDate]), [
    ['Acme Corp', 'Software Engineer', 'Jan 2021', 'Present'], ['Globex', 'Web Developer', 'Jun 2018', 'Dec 2020'],
  ]);
  assert.match(jobs[0].description, /Full-time/);
  assert.match(jobs[1].description, /Contract/);
};

test('each job keeps its type after dates set off with bars', () => {
  eachKeepsItsType('Acme Corp | Jan 2021 – Present | Full-time\nSoftware Engineer\n- Built the billing service.\n\nGlobex | Jun 2018 – Dec 2020 | Contract\nWeb Developer\n- Built the shop.');
});

test('and where the type is beside the employer, the dates beside the title', () => {
  eachKeepsItsType('Acme Corp | Full-time\nSoftware Engineer | Jan 2021 – Present\n- Built the billing service.\n\nGlobex | Contract\nWeb Developer | Jun 2018 – Dec 2020\n- Built the shop.');
});

test('with the dates alone on their line each job keeps it, as it did', () => {
  eachKeepsItsType('Acme Corp · Full-time\nSoftware Engineer\nJan 2021 – Present\n- Built the billing service.\n\nGlobex · Contract\nWeb Developer\nJun 2018 – Dec 2020\n- Built the shop.');
});

// "Freelance" is often all a job says of its employer: "Web Developer" over "Freelance" over its dates. The rule that
// keeps "Full-time" from being read as an employer took that word too, so the job came in with no employer and the word
// stood in its description.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const jobsOf = (text) => resumeFromText(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${text}`)
  .sections.filter((s) => s.type === 'experience').flatMap((s) => s.items);
const only = (job) => {
  const items = jobsOf(`${job}\n- Built sites for local shops.`);
  assert.equal(items.length, 1);
  return items[0];
};
const fields = (j) => [j.company, j.role, j.startDate, j.current ? 'Present' : j.endDate];
const LIST = '<ul><li>Built sites for local shops.</li></ul>';

test('a job whose only employer is "Freelance" keeps it as the employer, wherever its dates stand', () => {
  for (const job of ['Web Developer\nFreelance\nJan 2018 – Present', 'Freelance\nWeb Developer\nJan 2018 – Present',
    'Web Developer\tJan 2018 – Present\nFreelance', 'Freelance\nWeb Developer\tJan 2018 – Present',
    'Web Developer | Freelance | Jan 2018 – Present', 'Web Developer · Freelance\nJan 2018 – Present']) {
    const j = only(job);
    assert.deepEqual(fields(j), ['Freelance', 'Web Developer', 'Jan 2018', 'Present'], job);
    assert.equal(j.description, LIST, job);
  }
});

test('so does one whose title is a trade', () => {
  assert.deepEqual(fields(only('Photographer\nFreelance\nJan 2018 – Present')), ['Freelance', 'Photographer', 'Jan 2018', 'Present']);
});

test('and one right after the list of the job above', () => {
  const jobs = jobsOf('Acme Corp\nSoftware Engineer\tJan 2021 – Present\n- Built the billing service.\nFreelance\nWeb Developer\tJun 2018 – Dec 2020\n- Built sites for local shops.');
  assert.deepEqual(jobs.map(fields), [['Acme Corp', 'Software Engineer', 'Jan 2021', 'Present'], ['Freelance', 'Web Developer', 'Jun 2018', 'Dec 2020']]);
  assert.deepEqual(jobs.map((j) => j.description), ['<ul><li>Built the billing service.</li></ul>', LIST]);
});

test('beside an employer it is the job’s text, as it was', () => {
  for (const [job, want] of [['Acme Corp\nWeb Developer\nFreelance', ['Acme Corp', 'Web Developer']], ['Acme Corp\nFreelance', ['Acme Corp', '']]]) {
    const j = only(`${job}\nJun 2019 – Aug 2019`);
    assert.deepEqual(fields(j), [...want, 'Jun 2019', 'Aug 2019']);
    assert.equal(j.description, `<p>Freelance</p>${LIST}`);
  }
});

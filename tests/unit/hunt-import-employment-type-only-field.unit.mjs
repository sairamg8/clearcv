// "Self-employed" and "Internship" are often all a job says of its employer or of its title: "Web Developer" over
// "Self-employed", "Acme Corp" over "Internship". The rule that keeps "Full-time" from being read as an employer took
// those too, so the first job came in with no employer and the second with no title, the word in the description instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const only = (job) => {
  const items = resumeFromText(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${job}\n- Built sites for local shops.`)
    .sections.filter((s) => s.type === 'experience').flatMap((s) => s.items);
  assert.equal(items.length, 1);
  return items[0];
};
const fields = (j) => [j.company, j.role, j.startDate, j.current ? 'Present' : j.endDate];

test('a job whose only employer is "Self-employed" keeps it as the employer', () => {
  assert.deepEqual(fields(only('Web Developer\nSelf-employed\nJan 2018 – Present')), ['Self-employed', 'Web Developer', 'Jan 2018', 'Present']);
});

test('a job whose only title is "Internship" keeps it as the title', () => {
  assert.deepEqual(fields(only('Acme Corp\nInternship\nJun 2019 – Aug 2019')), ['Acme Corp', 'Internship', 'Jun 2019', 'Aug 2019']);
});

test('beside an employer and a title, either one is the job’s text, as it was', () => {
  for (const type of ['Self-employed', 'Internship']) {
    const j = only(`Acme Corp\nWeb Developer\n${type}\nJun 2019 – Aug 2019`);
    assert.deepEqual(fields(j), ['Acme Corp', 'Web Developer', 'Jun 2019', 'Aug 2019']);
    assert.equal(j.description, `<p>${type}</p><ul><li>Built sites for local shops.</li></ul>`);
  }
});

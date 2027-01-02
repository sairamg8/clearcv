// A heading typed with wide gaps between its words ("WORK   EXPERIENCE", and the letter-spaced "W O R K   E X P E R I E N C E"
// of some Word templates) had the gap read as a column, and a line with a column is no heading: its section was lost, and
// every job went into the section above, here the summary. A name typed so ("CASEY   EXAMPLE") lost its surname to the
// job title. Headings are matched by their letters alone, so the gaps never mattered before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const resumeWith = (summary, experience, name = 'Casey Example') => resumeFromText(`${name}
casey@example.com

${summary}
Engineer who builds calm tools for people who work with data all day.

${experience}
Acme Corp | Jan 2021 – Present
Software Engineer
- Built the billing service.`);
const readsRight = (r) => {
  assert.equal(r.personal.summary, '<p>Engineer who builds calm tools for people who work with data all day.</p>');
  assert.deepEqual(r.sections.map((s) => s.type), ['experience']);
  assert.deepEqual(r.sections[0].items.map((j) => [j.company, j.role, j.startDate, j.current]), [['Acme Corp', 'Software Engineer', 'Jan 2021', true]]);
};

test('a heading with wide gaps between its words starts its section', () => {
  readsRight(resumeWith('PROFILE', 'WORK   EXPERIENCE'));
});

test('so does a letter-spaced one', () => {
  readsRight(resumeWith('P R O F I L E', 'W O R K   E X P E R I E N C E'));
});

test('a name with a wide gap between its words is one name', () => {
  const { personal } = resumeWith('PROFILE', 'WORK EXPERIENCE', 'CASEY   EXAMPLE');
  assert.deepEqual([personal.name, personal.title, personal.email], ['Casey Example', '', 'casey@example.com']);
});

test('one blank between the words reads as it did, and so does a one-word letter-spaced heading', () => {
  readsRight(resumeWith('PROFILE', 'WORK EXPERIENCE'));
  readsRight(resumeWith('P R O F I L E', 'E X P E R I E N C E'));
});

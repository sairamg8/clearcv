// "B.Tech from ABC Institute with 78% in 2023" is a school's entry, but the rule for it took every line of an education
// section with "from … in <year>": a sentence under a school, "Won a research grant from the National Science Foundation
// in 2017.", became a second school called "Won a research grant", and left the entry it belongs to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const schools = (text) => resumeFromText(`Casey Example\ncasey@example.com\n\nEDUCATION\n${text}`)
  .sections.filter((s) => s.type === 'education').flatMap((s) => s.items)
  .map((e) => [e.institution, e.degree, e.startDate, e.endDate, e.description]);
const OREGON = 'University of Oregon | 2014 – 2018\nBSc Computer Science\n';

test('a sentence with "from" and a year under a school stays in its description', () => {
  for (const line of ['Won a research grant from the National Science Foundation in 2017.', 'Transferred from Portland Community College in 2016.']) {
    assert.deepEqual(schools(OREGON + line), [['University of Oregon', 'BSc Computer Science', '2014', '2018', `<p>${line}</p>`]]);
  }
});

test('a degree "from" a school is still an entry, and a sentence with no year is text', () => {
  assert.deepEqual(schools('BSc Physics from Lakeside University in 2019'), [['Lakeside University', 'BSc Physics', '', '2019', '']]);
  const line = 'Won a research grant from the National Science Foundation.';
  assert.deepEqual(schools(OREGON + line), [['University of Oregon', 'BSc Computer Science', '2014', '2018', `<p>${line}</p>`]]);
});

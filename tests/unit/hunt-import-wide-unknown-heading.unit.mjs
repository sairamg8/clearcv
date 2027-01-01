// "RESEARCH EXPERIENCE", a heading the import does not know, starts a section of its own in capitals. Typed with several
// blanks or a tab between its words it was read as a line with two columns, and a line with columns is no heading: the
// heading and every entry under it went into the section above.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const sectionsOf = (text) => resumeFromText(`Casey Example\ncasey@example.com\n\nEXPERIENCE\nAcme Corp\tJan 2021 – Present\nSoftware Engineer\n- Built the billing service.\n\n${text}`)
  .sections.map((s) => [s.type, s.title, s.items.map((i) => ({ ...i, id: '' }))]);
const under = (heading) => sectionsOf(`${heading}\nNorthwind Lab\tJan 2019 – Dec 2020\nResearch Assistant\n- Ran the trials.`);

test('with one blank between its words an unknown heading in capitals starts its section', () => {
  const [jobs, research] = under('RESEARCH EXPERIENCE');
  assert.deepEqual([jobs[0], jobs[2].length, research[0], research[1]], ['experience', 1, 'custom', 'Research Experience']);
  assert.match(JSON.stringify(research[2]), /Northwind Lab.*Research Assistant.*Ran the trials/);
});

test('so it does with several blanks or a tab between them', () => {
  for (const gap of ['   ', '        ', '\t']) assert.deepEqual(under(`RESEARCH${gap}EXPERIENCE`), under('RESEARCH EXPERIENCE'));
  assert.deepEqual(under('SELECTED   CONFERENCE   TALKS:'), under('SELECTED CONFERENCE TALKS:'));
  const text = (heading) => sectionsOf(`${heading}\nA course on public speaking.`);
  assert.deepEqual(text('PROFESSIONAL   DEVELOPMENT'), text('PROFESSIONAL DEVELOPMENT'));
});

test('a known heading with a tab between its words starts its section too', () => {
  assert.deepEqual(sectionsOf('TECHNICAL\tSKILLS\nTools: Git, Figma'), sectionsOf('TECHNICAL SKILLS\nTools: Git, Figma'));
});

test('an employer in capitals with its place beside it is no heading', () => {
  const [jobs, ...others] = sectionsOf('GLOBEX\tREMOTE\nWeb Developer\nJan 2018 – Dec 2020\n- Built the shop.');
  assert.deepEqual(others, []);
  assert.deepEqual(jobs[2].map((j) => [j.company, j.role, j.location]), [['Acme Corp', 'Software Engineer', ''], ['GLOBEX', 'Web Developer', 'REMOTE']]);
});

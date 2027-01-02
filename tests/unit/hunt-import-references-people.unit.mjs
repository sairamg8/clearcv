// A References section came back as one block of text in a custom section, though the app has a section of its own for
// them, one entry a person. Where the text shows who is who, each person is an entry; where it does not, it stays text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownLines, resumeFromText } from '../../src/utils/importText.js';

const HEAD = 'Casey Example\ncasey@example.com\n\nEXPERIENCE\nAcme Corp | Jan 2021 – Present\nSoftware Engineer\n- Built the billing service.\n\n';
const last = (input) => resumeFromText(input).sections.at(-1);
const people = (s) => s.items.map((i) => [i.name, i.jobTitle, i.company, i.relationship, i.email, i.phone]);
const PAT = ['Pat Example', 'CTO', 'Acme Corp', 'Manager', 'pat@example.com', '555 0100'];
const JO = ['Jo Sample', 'Design Director', 'Globex', '', 'jo@example.com', ''];

test('two people set as the text export sets them are two references', () => {
  const s = last(`${HEAD}REFERENCES\nPat Example\nCTO, Acme Corp\nManager\npat@example.com | 555 0100\n\nJo Sample\nDesign Director, Globex\njo@example.com`);
  assert.deepEqual([s.type, s.title], ['references', 'References']);
  assert.deepEqual(people(s), [PAT, JO]);
});

test('so are they a field a line with no blank line between, and a line a person', () => {
  const stacked = last(`${HEAD}REFEREES\nPat Example\nCTO\nAcme Corp\nManager\npat@example.com\n555 0100\nJo Sample\nDesign Director\nGlobex\njo@example.com`);
  assert.deepEqual([stacked.type, stacked.title, people(stacked)], ['references', 'Referees', [PAT, JO]]);
  const listed = last(`${HEAD}REFERENCES\n- Pat Example, CTO, Acme Corp, Manager, pat@example.com, 555 0100\n- Jo Sample — Design Director, Globex — Email: jo@example.com`);
  assert.deepEqual([listed.type, people(listed)], ['references', [PAT, JO]]);
});

test('and two to a row, as the PDF prints its cards', () => {
  const s = last(`${HEAD}REFERENCES\nPat Example\tJo Sample\nCTO\tDesign Director\nAcme Corp\tGlobex\npat@example.com\tjo@example.com`);
  assert.deepEqual([s.type, people(s)], ['references', [['Pat Example', 'CTO', 'Acme Corp', '', 'pat@example.com', ''], JO]]);
});

test('and as the Markdown export writes them', () => {
  const s = last(markdownLines('# Casey Example\n\ncasey@example.com\n\n## References\n\n### **Pat Example** — *CTO, Acme Corp*\n*Manager*\n\n[pat@example.com](mailto:pat@example.com) | 555 0100\n\n### **Jo Sample** — *Design Director, Globex*\n[jo@example.com](mailto:jo@example.com)'));
  assert.deepEqual([s.type, people(s)], ['references', [PAT, JO]]);
});

test('a remark, a letter of praise and people who cannot be told apart stay text', () => {
  for (const [body, want] of [
    ['References available upon request.', '<p>References available upon request.</p>'],
    ['Casey built our shop in a month and it has never been down since.\nPat Example, CTO', '<p>Casey built our shop in a month and it has never been down since.</p><p>Pat Example, CTO</p>'],
    ['Pat Example\nCTO\nJo Sample\nDesign Director', '<p>Pat Example</p><p>CTO</p><p>Jo Sample</p><p>Design Director</p>'],
  ]) {
    const s = last(`${HEAD}REFERENCES\n${body}`);
    assert.deepEqual([s.type, s.title, s.items.length], ['custom', 'References', 1]);
    assert.equal(s.items[0].description.replace(/<br\s*\/?>/g, '</p><p>'), want);
  }
});

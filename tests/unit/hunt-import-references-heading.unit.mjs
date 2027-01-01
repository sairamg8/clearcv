// "REFERENCES" over "References available upon request.", the way a great many résumés end, lost its section: the remark
// was read as a heading of its own, so the References heading had nothing under it, and both lines became two paragraphs
// of "Additional Information". The app's own Markdown and Word files of such a section came back so too. A remark under
// another section's entry is still set apart from that entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownLines, resumeFromText } from '../../src/utils/importText.js';

const JOB = 'Acme Corp | Jan 2021 – Present\nSoftware Engineer\n- Built the billing service.';
const sections = (input) => resumeFromText(input).sections.map((s) => [s.title, s.type === 'custom' ? s.items.map((i) => i.description) : s.items.length]);

test('a References heading keeps the remark under it', () => {
  assert.deepEqual(sections(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${JOB}\n\nREFERENCES\nReferences available upon request.`),
    [['Experience', 1], ['References', ['<p>References available upon request.</p>']]]);
});

test('and so does one a Markdown or Word file marks as a heading', () => {
  assert.deepEqual(sections(markdownLines('# Casey Example\n\ncasey@example.com\n\n## Experience\n\n### Acme Corp — Software Engineer\n*Jan 2021 – Present*\n\n- Built the billing service.\n\n## References\n\nReferences are available on request.')),
    [['Experience', 1], ['References', ['<p>References are available on request.</p>']]]);
});

test('with no heading over it, the remark is still no part of the entry above', () => {
  assert.deepEqual(sections(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${JOB}\n\nReferences available upon request.`),
    [['Experience', 1], ['Additional Information', ['<p>References available upon request.</p>']]]);
});

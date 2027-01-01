// Markdown delimiters must not change link targets or turn a link into an image.
// A Unicode filename must fit with the suffix added by the download action.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateMarkdownResume } from '../../src/utils/markdownExport.js';
import { markdownLines } from '../../src/utils/importText.js';
import { buildExportFilename, buildResumeFilename } from '../../src/utils/exportFilename.js';
import { generateAtsPlainText } from '../../src/utils/atsPlainText.js';
import { cpwtResumeToJsonResume, jsonResumeToCpwtResume } from '../../src/utils/jsonResume.js';

test('a closing parenthesis in a website belongs to the URL', () => {
  const website = 'https://example.org/a)b';
  const md = generateMarkdownResume({ personal: { website } });
  assert.ok(md.includes('(https://example.org/a\\)b)'));
  assert.equal(markdownLines(md).find((l) => l.links).links[0].url, website);
});

test('an exclamation before a link stays punctuation on export and import', () => {
  const summary = '<p>Wow!<a href="https://example.org">Portfolio</a></p>';
  const md = generateMarkdownResume({ personal: { summary } });
  assert.ok(md.includes('Wow\\![Portfolio]'));
  const line = markdownLines(md).find((l) => l.links);
  assert.ok(line.text.startsWith('Wow!Portfolio'));
  assert.equal(line.links[0].url, 'https://example.org');
});

test('multibyte names fit a 255-byte component with the longest download suffix', () => {
  for (const ch of ['山', '😀']) {
    const data = { personal: { name: ch.repeat(60), title: ch.repeat(60) } };
    for (const file of [buildExportFilename(data) + '_cover_letter.docx', buildResumeFilename(data) + '.json']) {
      assert.ok(Buffer.byteLength(file) <= 255);
      assert.ok(file.isWellFormed());
    }
  }
});

for (const render of [generateAtsPlainText, generateMarkdownResume]) {
  test(render.name + ' omits hidden legacy bullets', () => {
    const item = { institution: 'School', hiddenFields: ['bullets'], bullets: ['Secret note'] };
    const output = render({ sections: [{ type: 'education', title: 'Education', items: [item] }] });
    assert.match(output, /School/);
    assert.doesNotMatch(output, /Secret note/);
  });
}

test('JSON Resume omits the stale label of a cleared or hidden certificate link', () => {
  for (const fields of [{ url: '' }, { url: 'https://example.org', hiddenFields: ['url'] }]) {
    const item = { name: 'AWS', urlLabel: 'Private label', ...fields };
    const file = cpwtResumeToJsonResume({ sections: [{ type: 'certifications', items: [item] }] });
    assert.equal(file.certificates[0].name, 'AWS');
    assert.doesNotMatch(JSON.stringify(file), /Private label/);
  }
});

test('an external reference with contact details keeps its quote exactly once', () => {
  const ref = { name: 'Pat', reference: 'Excellent work', email: 'pat@example.org' };
  const resume = jsonResumeToCpwtResume({ basics: { name: 'Alice' }, references: [ref] });
  const check = (data) => {
    const item = data.sections.find((s) => s.type === 'references').items[0];
    assert.equal(item.relationship, ref.reference);
    assert.equal(item.email, ref.email);
  };
  check(resume);
  check(jsonResumeToCpwtResume(cpwtResumeToJsonResume(resume)));
});

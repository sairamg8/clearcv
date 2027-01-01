// An application copy makes a labelled line of a job's description ("Tech: React, Node.js") a list item, as Workday
// drops it otherwise. A line that already starts with a typed bullet, which is what a paste from a PDF viewer leaves
// ("• Tech: React, Node.js"), kept that bullet inside the new item, so the copies printed two: "• • Tech: React, Node.js".
import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, experience, loadModule, render, read, renderDocx, allText } from './harness.mjs';
import { generateAtsPlainText } from '../../src/utils/atsPlainText.js';

let applicationCopy;
before(async () => {
  await setup();
  ({ applicationCopy } = await loadModule('/src/utils/applicationCopy.js'));
});
after(teardown);

const cv = (description) => resume({ sections: [experience([{ role: 'Engineer', company: 'Northwind Systems', location: 'Portland, OR', startDate: 'Apr 2023', current: true, description }])] });
const both = [{ workday: false }, { workday: true }];
/** Two bullet marks in a row before a word: "• • Tech", "* - Tech", and Word's "•\t• Tech". */
const TWO_BULLETS = /[•*]\s*[•–-]\s*(Tech|Led)/;

async function texts(description, options) {
  const copy = applicationCopy(cv(description), options);
  return { pdf: allText(await read(await render(copy))), word: (await renderDocx(copy)).texts.join('\n'), text: generateAtsPlainText(copy) };
}

it('prints one bullet before a labelled line that was typed with its own', async () => {
  for (const typed of ['•', '-', '–']) {
    const description = `${typed} Built the client portal.<br>${typed} Tech: React, Node.js, Redis<br>${typed} Led the move: planned, tested and shipped it.`;
    for (const options of both) {
      for (const [file, got] of Object.entries(await texts(description, options))) {
        assert.match(got, /Tech: React, Node\.js, Redis/, file);
        assert.doesNotMatch(got, TWO_BULLETS, `${file}, typed "${typed}": ${got}`);
      }
    }
  }
});

it('control: the same line typed with no bullet becomes one list item', async () => {
  for (const options of both) {
    const { pdf, word, text } = await texts('Built the client portal.<br>Tech: React, Node.js, Redis', options);
    assert.match(pdf, /• Tech: React, Node\.js, Redis/);
    assert.match(word, /^•\tTech: React, Node\.js, Redis$/m);
    assert.match(text, /^\* Tech: React, Node\.js, Redis$/m);
    for (const got of [pdf, word, text]) assert.doesNotMatch(got, TWO_BULLETS);
  }
});

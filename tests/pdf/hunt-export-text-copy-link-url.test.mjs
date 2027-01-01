// The application copies print every web address whole, "https://" and all. The text copy left it off a Link URL typed
// without it ("linkedin.com/in/casey-example" beside the field "casey-example"), which the PDF and Word copies print
// whole: only an address typed in the field itself, or a Link URL typed with "https://", came out whole in all three.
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

const both = [{ workday: false }, { workday: true }];
async function copies(personal, options) {
  const cv = resume({ personal: { email: 'casey@example.com', ...personal }, sections: [experience([{ role: 'Engineer', company: 'Northwind Systems' }])] });
  const copy = applicationCopy(cv, options);
  return { pdf: allText(await read(await render(copy))), word: (await renderDocx(copy)).texts.join('\n'), text: generateAtsPlainText(copy) };
}

it('prints a Link URL typed without "https://" whole in all three copies', async () => {
  const personal = { website: 'Portfolio', websiteUrl: 'casey.example.com/work', linkedin: 'casey-example', linkedinUrl: 'linkedin.com/in/casey-example' };
  for (const options of both) {
    for (const [file, got] of Object.entries(await copies(personal, options))) {
      for (const address of ['https://casey.example.com/work', 'https://linkedin.com/in/casey-example']) assert.ok(got.includes(address), `${file}: no ${address} in ${got}`);
    }
  }
});

it('control: an address typed in the field itself prints whole in all three copies', async () => {
  for (const options of both) {
    for (const [file, got] of Object.entries(await copies({ linkedin: 'linkedin.com/in/casey-example' }, options))) {
      assert.ok(got.includes('https://linkedin.com/in/casey-example'), `${file}: ${got}`);
    }
  }
});

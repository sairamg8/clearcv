// "Clients: Acme, Globex" under a job's dated line is the job's text. The rule for it took every line with a colon after
// a few words, so a job title with one ("Senior Consultant: Financial Services" under "Acme Corp ⇥ Jan 2019 – Present",
// the layout of the app's own PDF and Word files) came in as a paragraph of the description and the job had no title.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const only = (text) => {
  const items = resumeFromText(`Casey Example\ncasey@example.com\n\nEXPERIENCE\n${text}\n• Led a team of four.`)
    .sections.filter((s) => s.type === 'experience').flatMap((s) => s.items);
  assert.equal(items.length, 1);
  return [items[0].company, items[0].role, items[0].location, items[0].description];
};
const LIST = '<ul><li>Led a team of four.</li></ul>';

test('a job title with a colon in it is the title', () => {
  assert.deepEqual(only('Acme Corp\tJan 2019 – Present\nSenior Consultant: Financial Services'),
    ['Acme Corp', 'Senior Consultant: Financial Services', '', LIST]);
  assert.deepEqual(only('Acme Corp\tJan 2019 – Present\nLead Engineer: Payments\tPortland, OR'),
    ['Acme Corp', 'Lead Engineer: Payments', 'Portland, OR', LIST]);
});

test('a label with its list is still the job’s text, and a title with no colon the title', () => {
  assert.deepEqual(only('Acme Corp\tJan 2019 – Present\nClients: Globex, Initech'), ['Acme Corp', '', '', `<p>Clients: Globex, Initech</p>${LIST}`]);
  assert.deepEqual(only('Acme Corp\tJan 2019 – Present\nLead Engineer, Payments\tPortland, OR'), ['Acme Corp', 'Lead Engineer, Payments', 'Portland, OR', LIST]);
});

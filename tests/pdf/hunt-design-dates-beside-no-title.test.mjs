// Dates beside the title (ATS Professional, or Design → Dates → "Beside the title"): an entry with a date and no
// title printed the bar that parts the two in front of nothing, "| Jan 2022 – Dec 2023". A project not named
// yet, a custom entry that is only a date and a text, a certification with its name still to come. EndRow leaves
// the bar out when it is given no text, but these entries hand it an empty one. Word prints the date alone.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, section, loadModule, render, read, allItems, renderDocx } from './harness.mjs';

before(setup);
after(teardown);

const DATES = 'Jan 2022 – Dec 2023';
const ENTRIES = {
  projects: (name) => section('projects', [{ name, startDate: 'Jan 2022', endDate: 'Dec 2023', description: '<p>Moved the ledger to the cloud.</p>' }]),
  custom: (title) => section('custom', [{ title, date: DATES, description: '<p>Moved the ledger to the cloud.</p>' }]),
  certifications: (name) => section('certifications', [{ name, date: 'Jan 2022', expiry: 'Dec 2023' }]),
};

/** `type`'s one entry, titled `title`, on ATS Professional. */
async function onAtsProfessional(type, title) {
  const { withTemplate } = await loadModule('/src/utils/templateSwitch.js');
  return withTemplate(resume({ template: 'classic', personal: { name: 'Casey Example' }, sections: [ENTRIES[type](title)] }), 'classic', 'ats-professional');
}
/** The line the entry's date prints on, its texts left to right. */
async function dateLine(r) {
  const items = allItems(await read(await render(r)));
  const date = items.find((t) => t.str.includes('Jan 2022'));
  assert.ok(date, 'the date prints');
  return items.filter((t) => t.page === date.page && Math.abs(t.y - date.y) < 2).sort((a, b) => a.x - b.x)
    .map((t) => t.str.trim()).join(' ').replace(/\s+/g, ' ');
}

describe('a date beside a title that is not there', () => {
  for (const type of Object.keys(ENTRIES)) {
    it(`control: ${type}, titled, prints "title | date"`, async () => {
      assert.equal(await dateLine(await onAtsProfessional(type, 'Ledger Sync')), `Ledger Sync | ${DATES}`);
    });

    it(`${type}, with no title, prints the date alone`, async () => {
      const r = await onAtsProfessional(type, '');
      const word = (await renderDocx(r)).texts.map((t) => t.trim());
      assert.ok(word.includes(DATES), 'as Word does');
      assert.equal(await dateLine(r), DATES);
    });
  }
});

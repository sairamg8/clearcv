// "Align left" in a description of a section whose Alignment is Center did nothing in Chrome, Edge and Safari: the bullet
// went on printing at the centre. The field shows its text at the left whatever the section's Alignment is, and the
// browser's own justifyLeft writes no style on a line it finds at the left already, so nothing was saved (Firefox writes
// it). A block the editor aligned keeps its alignment in the PDF and Word, and this one never got any.
import { test, expect } from '@playwright/test';
import { visitEditor } from './pw-helpers.js';
import { parseRichText } from '../../src/utils/richText.js';

const SECTIONS = [{
  id: 'exp', type: 'experience', title: 'Experience', visible: true, settings: { spacing: 'normal', alignment: 'center' },
  items: [{
    id: 'e1', company: 'Acme', role: 'Staff Engineer', startDate: 'Jan 2020', endDate: 'Dec 2021',
    description: '<ul><li>Led the payments team</li><li>Built the ledger service</li></ul>',
  }],
}];

/** The alignment of each bullet as it is saved, once `title` is pressed with the caret in the first. */
async function alignmentsAfter(page, title) {
  await visitEditor(page, 'classic', { sections: SECTIONS });
  await page.getByText('Staff Engineer', { exact: true }).first().click(); // the entry's card opens
  const editor = page.locator('[contenteditable="true"]').filter({ hasText: 'payments team' });
  await editor.locator('li').first().click();
  await editor.locator('xpath=..').getByTitle(title).click();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('cpwtcv_v1')).resumes[0].sections[0].items[0].description);
  return async () => parseRichText(await saved()).map((block) => block.align);
}

test('Align left puts a bullet of a centred section at the left', async ({ page }) => {
  await expect.poll(await alignmentsAfter(page, 'Align left')).toEqual(['left', null]);
});

test('Align right puts it at the right (the control)', async ({ page }) => {
  await expect.poll(await alignmentsAfter(page, 'Align right')).toEqual(['right', null]);
});

// An empty bullet (Enter at the end of a bullet, then the field left) comes back holding a no-break space: the sanitizer
// writes an empty line as one, so that it prints with its height, and gives an empty paragraph, but not an empty bullet,
// its <br> back. What was typed in that bullet later stood after the space: " Ran QA", one space out of line with the
// bullets around it in the PDF and Word. Fictional data.
import { test, expect } from '@playwright/test';
import { visitEditor } from './pw-helpers.js';
import { parseRichText } from '../../src/utils/richText.js';

/** The entry's description editor, opened on `description`. */
async function opened(page, description) {
  await visitEditor(page, 'classic', { sections: [{
    id: 'exp', type: 'experience', title: 'Experience', visible: true, settings: { spacing: 'normal' },
    items: [{ id: 'e1', company: 'Acme', role: 'Staff Engineer', startDate: 'Jan 2020', endDate: 'Dec 2021', description }],
  }] });
  await page.getByText('Staff Engineer', { exact: true }).first().click(); // the entry's card opens
  const editor = page.locator('[contenteditable="true"]').filter({ hasText: 'payments team' });
  await expect(editor).toBeVisible();
  return editor;
}

/** Each saved line's text, a no-break space written out so a failure shows it. */
const savedLines = async (page) => {
  const html = await page.evaluate(() => JSON.parse(localStorage.getItem('cpwtcv_v1')).resumes[0].sections[0].items[0].description);
  return parseRichText(html).map((block) => block.runs.map((run) => run.text).join('').replaceAll('\u00a0', '[nbsp]'));
};

test('text typed in a bullet left empty starts with its first letter', async ({ page }) => {
  const editor = await opened(page, '<ul><li>Led the payments team</li><li><br></li><li>Built the ledger</li></ul>');
  await editor.locator('li').nth(1).click();
  await page.keyboard.type('Ran QA');
  await expect(editor.locator('li').nth(1)).toContainText('Ran QA');
  await expect.poll(() => savedLines(page)).toEqual(['Led the payments team', 'Ran QA', 'Built the ledger']);
});

test('text typed in a bullet just made with Enter does too (the control)', async ({ page }) => {
  const editor = await opened(page, '<ul><li>Led the payments team</li><li>Built the ledger</li></ul>');
  await editor.locator('li').first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Ran QA');
  await expect.poll(() => savedLines(page)).toEqual(['Led the payments team', 'Ran QA', 'Built the ledger']);
});

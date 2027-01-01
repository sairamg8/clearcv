// SWEEP-07: "Bullet list" pressed on a line just typed. Chromium set the caret at the line's start, so the next letters
// went in front of the text ("Xtwo"); so did "Numbered list", and either pressed again to take the list off.
import { test, expect } from '@playwright/test';
import { buildTestState, STORAGE_KEY } from '../helpers.js';

test('the caret stays where it was when a line becomes a list item, and back', async ({ page }) => {
  await page.addInitScript(([key, state]) => localStorage.setItem(key, JSON.stringify(state)), [STORAGE_KEY, buildTestState('classic')]);
  await page.goto('/');
  await page.locator('[data-testid="resume-card"]').first().click();
  const box = page.getByRole('textbox', { name: 'Professional summary' });
  await box.click();
  for (const list of ['Bullet list', 'Numbered list']) {
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.press('Delete');
    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    const button = page.getByRole('button', { name: list }).first();
    await button.click();
    await page.keyboard.type(' and');
    await expect(box.locator('li')).toHaveText('two and');
    await button.click();
    await page.keyboard.type(' more');
    await expect(box).toContainText('two and more');
    // In the middle of the line too.
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowLeft');
    await button.click();
    await page.keyboard.type('!');
    await expect(box.locator('li')).toHaveText('two and! more');
  }
});

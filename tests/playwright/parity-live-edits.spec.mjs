import { test, expect } from '@playwright/test';
import { visitEditor, openDesignPanel } from './pw-helpers.js';
import { extractPdfTextRuns } from '../pdf-utils.js';
import { hookPreviewPdfs, settledPreview, previewPdf, downloadedPdf, drawingDiff, canvasVsPdf } from './parity-helpers.js';

test('each live design edit changes the drawing and downloads exactly the displayed pages', async ({ page }) => {
  test.setTimeout(120_000);
  await hookPreviewPdfs(page);
  await visitEditor(page, 'classic', {
    settings: { contactStyle: 'icon', iconSet: 'lucide', iconSize: 11, fontSizeBase: 11, textColor: '#1a1a1a' },
  });
  await openDesignPanel(page);
  const dock = page.getByTestId('dock-design');
  let previous;
  async function verify(label, size, color) {
    await settledPreview(page);
    const shown = await previewPdf(page);
    if (previous) expect(await drawingDiff(previous, shown), label).not.toEqual([]);
    const file = await downloadedPdf(page);
    expect(Buffer.from(file).equals(Buffer.from(shown)), label).toBe(true);
    expect(await canvasVsPdf(page, file), label).toBeNull();
    const runs = await extractPdfTextRuns(file);
    expect(runs.some((r) => r.fontSize === size && r.colorHex === color), label).toBe(true);
    const pages = await page.locator('[data-preview-status="ready"] canvas').count();
    console.log(`Verified ${label}, ${pages} pages, ${file.length} identical bytes, 0 differing channels, ${size}pt ${color}`);
    previous = shown;
  }

  await verify('initial', 11, '#1a1a1a');
  await dock.getByText('Filled', { exact: true }).click();
  await verify('filled icons', 11, '#1a1a1a');
  await dock.getByText('Icon size', { exact: true }).locator('..').getByText('+', { exact: true }).click();
  await verify('12px icon setting', 11, '#1a1a1a');
  await dock.getByText('Typography', { exact: true }).click();
  await dock.getByText('Base', { exact: true }).locator('..').getByText('+', { exact: true }).click();
  await verify('larger type', 12, '#1a1a1a');
  await dock.getByText('Colors', { exact: true }).click();
  await dock.getByLabel('Custom text color').fill('#334155');
  await verify('slate text', 12, '#334155');
});

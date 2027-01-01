// SWEEP-24: offline, a name in Chinese or Arabic printed as ")C14": its font comes from the web, and nothing said so.
// The preview's font notice now names a few of those letters, before any font it also misses, and clears once a build
// draws them. Text the bundled fonts draw says nothing, offline or not.
import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';

const realFetch = globalThis.fetch;
before(setup);
after(async () => { globalThis.fetch = realFetch; await teardown(); });

it('letters no font could be loaded for are named, others are not', async () => {
  const { resolvePdfFonts } = await loadModule('/src/templates/pdf/shared/pdfFontLoader.js');
  const { fontFallback, fontFallbackMessage } = await loadModule('/src/utils/fontFallback.js');
  globalThis.fetch = (url, ...rest) => (String(url).startsWith('https://') ? Promise.reject(new Error('offline')) : realFetch(url, ...rest));
  await resolvePdfFonts({ font: 'notosans' }, 'Zoë Müller — Инженер, Αθήνα');
  assert.equal(fontFallback(), null);
  for (const [settings, text, letters] of [[{ font: 'notosans' }, 'Ana 王小明', '王 小 明'], [{ customFont: 'Lora' }, 'Ana 王小明', '王 小 明']]) {
    await resolvePdfFonts(settings, text);
    assert.match(fontFallbackMessage(fontFallback(), false), new RegExp(`^Letters such as “${letters}” print wrongly.*online before you export\\.$`));
  }
  await resolvePdfFonts({ customFont: 'Lora' }, 'Ana');
  assert.match(fontFallbackMessage(fontFallback(), false), /^Lora could not be loaded/);
  await resolvePdfFonts({ font: 'notosans' }, 'Ana');
  assert.equal(fontFallback(), null);
});

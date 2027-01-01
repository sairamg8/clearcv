// Downloading an application copy changed the font warning above the editor's preview. The copy is another
// design of the résumé and prints in Open Sans whatever font the résumé uses, and its PDF build set the
// warning as the preview's own build does. So "Testface Missing could not be loaded — the PDF uses Noto Sans
// in its place." went away while the résumé still printed in Noto Sans, and offline a résumé that is in Noto
// Sans was told that Open Sans, which it does not use, could not be loaded. The page pictures of the gallery
// and the dashboard had the same fault (R4-PDF-01, r4pdf-font-notice.test.mjs): the warning speaks of the
// open résumé only.
import { after, afterEach, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, loadModule } from './harness.mjs';
import { mount } from './fake-dom.mjs';
import { fakeFontsource } from './fake-fontsource.mjs';

const realFetch = globalThis.fetch;

let fonts;
before(async () => {
  await setup();
  fonts = await loadModule('/src/utils/fontFallback.js');
});
afterEach(() => {
  fonts.setFontFallback(null);
  globalThis.fetch = realFetch;
});
after(teardown);

const ACCOUNT = { uid: 'u1', email: 'someone@example.com', displayName: 'Google Person' };

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise((r) => { setImmediate(r); });
};

/** The Export menu of an editor open on `r` (as 60-export-filename mounts it): `fn(run)`, and `run(name, ...args)` one download. */
async function withEditor(r, fn) {
  const { useEditorExports } = await loadModule('/src/hooks/useEditorExports.js');
  const state = { hook: null };
  function Editor({ resume: data, tab }) {
    state.hook = useEditorExports({ resume: data, activeTab: tab, authUser: ACCOUNT, importResume: () => {}, navigate: () => {} });
    return null;
  }
  const view = mount(Editor, { resume: r, tab: 'resume' });
  const downloads = [];
  const make = view.document.createElement.bind(view.document);
  view.document.createElement = (tag) => {
    const el = make(tag);
    if (String(tag).toLowerCase() === 'a') el.click = () => { downloads.push(el.download); };
    return el;
  };
  try {
    await fn(async (name, ...args) => {
      const had = downloads.length;
      await state.hook[name](...args);
      await flush();
      assert.equal(state.hook.exportError, null, `${name} failed: ${state.hook.exportError}`);
      assert.equal(downloads.length, had + 1, `${name} downloads one file`);
    });
  } finally {
    await view.unmount();
  }
}

/** The font CDN out of reach; the harness's own server (the bundled Noto Sans) answers as ever. */
function offline() {
  globalThis.fetch = async (url, opts) => {
    if (!String(url).includes('cdn.jsdelivr.net')) return realFetch(url, opts);
    throw new TypeError('fetch failed');
  };
}

// First in the file: once a case below has loaded Open Sans, offline no longer misses it.
it('offline, a copy does not tell a résumé in Noto Sans that Open Sans could not be loaded', async () => {
  offline();
  await withEditor(resume({ settings: { font: 'notosans' } }), async (run) => {
    for (const workday of [true, false]) {
      await run('handleApplicationExport', 'pdf', workday);
      assert.equal(fonts.fontFallback(), null, `workday ${workday}: the résumé does not use Open Sans`);
    }
  });
});

it('a copy leaves the warning of a résumé whose own font could not be loaded', async () => {
  const cdn = fakeFontsource({ missing: ['testface-missing'] });
  try {
    await withEditor(resume({ settings: { customFont: 'Testface Missing' } }), async (run) => {
      await run('handleExportPDF');
      assert.equal(fonts.fontFallback(), 'Testface Missing', 'the résumé prints in Noto Sans, and the editor says so');
      for (const workday of [true, false]) {
        await run('handleApplicationExport', 'pdf', workday);
        assert.equal(fonts.fontFallback(), 'Testface Missing', `workday ${workday}: the résumé still prints in Noto Sans`);
      }
    });
  } finally {
    cdn.restore();
  }
});

it('control: the résumé’s own PDF sets the warning, and clears it when its font loads', async () => {
  const cdn = fakeFontsource({ missing: ['testface-missing'] });
  try {
    await withEditor(resume({ settings: { customFont: 'Testface Missing' } }), (run) => run('handleExportPDF'));
    assert.equal(fonts.fontFallback(), 'Testface Missing');
    await withEditor(resume({ settings: { font: 'opensans' } }), (run) => run('handleExportPDF'));
    assert.equal(fonts.fontFallback(), null);
  } finally {
    cdn.restore();
  }
});

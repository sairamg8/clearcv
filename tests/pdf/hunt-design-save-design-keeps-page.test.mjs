// Design → Save my design on ATS Professional changed the page it saved. Saving puts the résumé on the new
// design's id, and two things ATS Professional prints hang on its own id alone: the dates and places beside
// the title (utils/datePlacement.js) and no "Name · Page 2" line (PdfRunningHeader). The saved look carries
// neither, so the click moved every date to the right margin and put the page line back into the job that
// crosses the page, and the design picked on another résumé printed the same wrong page. Saving a look keeps
// the page as it is, as it does on every other design.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { setup, teardown, resume, experience, section, loadModule, render, read, allItems } from './harness.mjs';

before(setup);
after(teardown);

class MemoryStorage {
  constructor(entries) { this.map = new Map(entries); }
  get length() { return this.map.size; }
  key(i) { return [...this.map.keys()][i] ?? null; }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}

/** Every résumé after `act(store)` in the editor's own store, `activeId` open (as 93-picker-my-designs). */
async function inStore(resumes, activeId, act) {
  const { useAppStore } = await loadModule('/src/hooks/useResumeStore.js');
  globalThis.localStorage = new MemoryStorage([['cpwtcv_v1', JSON.stringify({ resumes, activeId })]]);
  let store = null;
  let done = false;
  function Probe() {
    store = useAppStore();
    if (!done) { done = true; act(store); }
    return null;
  }
  try { renderToString(createElement(Probe)); } finally { delete globalThis.localStorage; }
  return store.appState.resumes;
}

const LONG = `<ul>${'<li>Delivered a programme on time and under budget.</li>'.repeat(40)}</ul>`;
const cv = (id) => ({ ...resume({
  template: 'classic',
  personal: { name: 'Casey Example' },
  sections: [
    experience([
      { role: 'Senior Engineer', company: 'Halcyon Payments', location: 'San Francisco, CA', startDate: 'Mar 2021', endDate: '', current: true, description: LONG },
      { role: 'Developer', company: 'Quill Works', location: 'Portland, OR', startDate: 'Jul 2015', endDate: 'Feb 2021', description: LONG },
    ]),
    section('education', [{ institution: 'University of Oregon', degree: 'BSc', startDate: 'Sep 2011', endDate: 'Jun 2015' }]),
  ],
}), id });

/** A résumé on the design `preset`, and the same one (with a plain second) after Save my design. */
async function saved(preset) {
  const { withTemplate } = await loadModule('/src/utils/templateSwitch.js');
  const open = withTemplate(cv('resume_a'), 'classic', preset);
  const [mine, other] = await inStore([open, cv('resume_b')], 'resume_a', (s) => s.saveDesign('Mine'));
  assert.match(mine.settings.templatePreset, /^design_/, 'the résumé is on the design it saved');
  return { open, mine, other };
}

const pagesOf = async (r) => read(await render(r));
/** The gap between the end of `left` and the start of `right` where they share a line, pt; null where they do not. */
function gap(pages, left, right) {
  const items = allItems(pages);
  const a = items.find((t) => t.str.includes(left));
  const b = items.find((t) => t.str.includes(right));
  return a && b && Math.abs(a.y - b.y) < 2 ? b.x - (a.x + a.w) : null;
}
const pageLines = (pages) => pages.filter((p) => /Casey Example · Page \d/.test(p.text)).length;

describe('Save my design keeps the page as it is', () => {
  it('control: on Harbor every text stays where it was', async () => {
    const { open, mine } = await saved('harbor');
    const placed = (pages) => pages.map((p) => p.items.map((t) => `${t.str}@${Math.round(t.x)},${Math.round(t.y)}`));
    assert.deepEqual(placed(await pagesOf(mine)), placed(await pagesOf(open)));
  });

  it('on ATS Professional the dates stay beside the title', async () => {
    const { open, mine } = await saved('ats-professional');
    const was = gap(await pagesOf(open), 'Senior Engineer', 'Mar 2021');
    assert.ok(was !== null && was < 14, `before saving the date is ${was} pt from the title`);
    const now = gap(await pagesOf(mine), 'Senior Engineer', 'Mar 2021');
    assert.ok(now !== null && now < 14, `after saving the date is ${now} pt from the title`);
  });

  it('on ATS Professional no page line comes back', async () => {
    const { open, mine } = await saved('ats-professional');
    const was = await pagesOf(open);
    assert.ok(was.length > 1, 'the résumé runs over a page');
    assert.equal(pageLines(was), 0, 'before saving');
    assert.equal(pageLines(await pagesOf(mine)), 0, 'after saving');
  });

  it('the design saved from ATS Professional prints its dates beside the title on another résumé', async () => {
    const { savedDesigns } = await loadModule('/src/constants/templatePresets.js');
    const { mine, other } = await saved('ats-professional');
    const [, picked] = await inStore([mine, other], 'resume_b', (s) => s.applyDesign(savedDesigns([mine])[0]));
    assert.equal(picked.settings.templatePreset, mine.settings.templatePreset);
    const title = picked.sections[0].settings?.titleOrder === 'role' ? 'Senior Engineer' : 'Halcyon Payments';
    const g = gap(await pagesOf(picked), title, 'Mar 2021');
    assert.ok(g !== null && g < 14, `the date is ${g} pt from the title`);
  });
});

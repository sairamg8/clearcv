// On ATS Professional a section added, or put back with ⋯ → Reset style, takes that look's layout: one column, the job's
// title first. Saving the look with Design → Save my design puts the résumé on the saved design's id, and the layout hung
// on ATS Professional's id alone, so the next section added printed in Classic's layout beside the others.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h, useState } from 'react';
import { setup, teardown, loadModule, resume } from './harness.mjs';
import { mount, elements, reactProps } from './fake-dom.mjs';
import { patchFakeDom, ev } from '../unit/ui-dom-harness.mjs';

before(async () => {
  await setup();
  patchFakeDom();
});
after(teardown);

/** A résumé on the design `preset`, saved as a design of the user's own, and the store's actions on it. */
async function savedFrom(preset) {
  const { withTemplate } = await loadModule('/src/utils/templateSwitch.js');
  const { createDesignActions } = await loadModule('/src/hooks/useResumeDesignActions.js');
  const { createSectionActions } = await loadModule('/src/hooks/useResumeSectionActions.js');
  const held = { cv: withTemplate(resume({ template: 'classic', sections: [] }), 'classic', preset) };
  const patch = (update) => { held.cv = update(held.cv); };
  createDesignActions(patch, () => {}).saveDesign('Mine');
  assert.match(held.cv.settings.templatePreset, /^design_/, 'the résumé is on the design it saved');
  return { held, withTemplate, sections: createSectionActions(patch) };
}

/** What a languages and an experience section added to the résumé store of the layout. */
function added({ held, sections }) {
  sections.addSection('languages');
  sections.addSection('experience');
  const [languages, experience] = held.cv.sections.slice(-2).map((s) => s.settings);
  return [languages.columns, experience.titleOrder === 'role', experience.titleStyle === 'stacked'];
}

/** The settings of a languages section after ⋯ → Reset style on a résumé with `settings`. */
async function reset(settings) {
  const { SortableSection } = await loadModule('/src/components/SectionEditor.jsx');
  const { ToastProvider } = await loadModule('/src/components/ui/Toast.jsx');
  const noop = () => {};
  const state = { current: null };
  function Page() {
    const [sec, setSec] = useState({ id: 'sec_lang', type: 'languages', title: 'Languages', visible: true, settings: { columns: 3 }, items: [{ id: 'l1', language: 'Spanish', proficiency: 'Fluent' }] });
    state.current = sec;
    return h(ToastProvider, null, h(SortableSection, {
      section: sec, template: 'classic', settings, updateSectionSettings: noop,
      updateSection: (id, fn) => setSec((s) => (s.id === id ? fn(s) : s)),
      removeSection: noop, addItem: noop, updateItem: noop, removeItem: noop, reorderItems: noop,
    }));
  }
  const view = mount(Page, {});
  try {
    const button = (test) => [...elements(view.document.body)].find((el) => el.tagName === 'BUTTON' && test(el));
    view.act(() => reactProps(button((el) => el.getAttribute('title') === 'Section options')).onClick(ev()));
    view.act(() => reactProps(button((el) => el.textContent.trim() === 'Reset style')).onClick());
    return state.current.settings;
  } finally { await view.unmount(); }
}

describe('A section added to a résumé on a saved design', () => {
  it('takes the layout of ATS Professional where the design was saved from it', async () => {
    assert.deepEqual(added(await savedFrom('ats-professional')), [1, true, true]);
  });

  it('and so does one put back with Reset style', async () => {
    const { held } = await savedFrom('ats-professional');
    assert.equal((await reset(held.cv.settings)).columns, 1);
  });

  it('control: on ATS Professional itself it does, on a design saved from Harbor it is laid out as Classic lays it out', async () => {
    assert.equal((await reset({ templatePreset: 'ats-professional' })).columns, 1);
    const harbor = await savedFrom('harbor');
    assert.deepEqual(added(harbor), [2, false, false]);
    assert.equal((await reset(harbor.held.cv.settings)).columns, 2);
  });

  it('control: another design picked after the saved one takes the layout away', async () => {
    const saved = await savedFrom('ats-professional');
    saved.held.cv = saved.withTemplate(saved.held.cv, 'classic', 'harbor');
    assert.deepEqual(added(saved), [2, false, false]);
  });
});

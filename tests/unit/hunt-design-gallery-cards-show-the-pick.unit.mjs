// Design → Browse templates over a résumé on Academic (or on a design, Ledger say): every other card was drawn and
// filtered in the look Academic had brought — its serif, centred header and dense spacing — though picking a card
// takes that look away (styleOnSwitch). The Serif filter listed every template, and Classic or Modern picked from it
// printed Noto Sans; Classic's picture was centred, and the pick printed on the left. A card shows the page its pick
// prints; what the user chose by hand stays theirs, on the card as on the pick.
// Run: node --test tests/unit/hunt-design-gallery-cards-show-the-pick.unit.mjs
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { kitLoader, patchFakeDom, mount, ev, reactProps, byAttr, byText, elements } from './ui-dom-harness.mjs';

let kit;
let TemplateGallery;
let ToastProvider;
let createBlankResume;
let withTemplate;
before(async () => {
  patchFakeDom();
  kit = await kitLoader();
  ({ TemplateGallery } = await kit.load('/src/components/TemplateGallery.jsx'));
  ({ ToastProvider } = await kit.load('/src/components/ui/Toast.jsx'));
  ({ createBlankResume } = await kit.load('/src/utils/defaultData.js'));
  ({ withTemplate } = await kit.load('/src/utils/templateSwitch.js'));
});
after(() => kit?.close());

const noop = () => {};
const onClassic = (settings = {}) => {
  const r = createBlankResume({ id: 'resume_a', name: 'A', template: 'classic' });
  return { ...r, personal: { ...r.personal, name: 'Casey Example' }, settings: { ...r.settings, ...settings } };
};

/** The gallery, open, over `resume`: the test ids shown, a chip clicked, a card's page picture. */
function gallery(resume) {
  const view = mount(() => h(ToastProvider, null, h(TemplateGallery, { open: true, onClose: noop, resume, designs: [], setTemplate: noop, updateSetting: noop, applyDesign: noop, restoreDesign: noop })), {});
  const root = () => byAttr(view.document.body, 'data-testid', 'template-gallery')[0];
  return {
    view,
    cards: () => [...byAttr(root(), 'data-testid')].map((el) => el.getAttribute('data-testid')).filter((id) => id.startsWith('gallery-')).map((id) => id.slice(8)),
    chip: (text) => view.act(() => reactProps(byText(root(), text)).onClick(ev())),
    // ResumeThumbnail draws a centred header's bars with margin-inline auto.
    centred: (id) => {
      const page = byAttr(byAttr(root(), 'data-testid', `gallery-${id}`)[0], 'data-look-thumb', 'page')[0];
      return [...elements(page)].some((el) => el.style?.marginInline === 'auto');
    },
  };
}

describe('a gallery card shows what its pick prints', () => {
  it('control: a serif and a centred header the user chose stay on every card, and on the pick', async () => {
    const mine = onClassic({ font: 'ptserif', headerAlign: 'center' });
    const pick = withTemplate(mine, 'minimal');
    assert.deepEqual([pick.settings.font, pick.settings.headerAlign], ['ptserif', 'center']);
    const g = gallery(mine);
    try {
      assert.equal(g.centred('template-minimal'), true);
      g.chip('Serif');
      assert.ok(g.cards().includes('template-minimal'));
    } finally { await g.view.unmount(); }
  });

  it('on Academic, the Serif filter leaves out the templates a pick prints in Noto Sans', async () => {
    const academic = withTemplate(onClassic(), 'academic');
    assert.equal(academic.settings.font, 'sourceserif', 'Academic brought its serif');
    for (const id of ['classic', 'modern']) assert.equal(withTemplate(academic, id).settings.font, 'notosans', `${id} picked`);
    const g = gallery(academic);
    try {
      g.chip('Serif');
      assert.ok(g.cards().includes('template-academic'), 'Academic is one');
      for (const id of ['template-classic', 'template-modern']) assert.ok(!g.cards().includes(id), `${id} is not`);
    } finally { await g.view.unmount(); }
  });

  it('on Academic, Classic\'s picture has its header on the left, as the pick prints it', async () => {
    const academic = withTemplate(onClassic(), 'academic');
    assert.equal(withTemplate(academic, 'classic').settings.headerAlign, 'left');
    const g = gallery(academic);
    try {
      assert.equal(g.centred('template-academic'), true, 'Academic\'s own is centred');
      assert.equal(g.centred('template-classic'), false);
    } finally { await g.view.unmount(); }
  });
});

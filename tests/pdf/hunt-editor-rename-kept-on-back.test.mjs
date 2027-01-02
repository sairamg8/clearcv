// The browser's Back (Alt+Left, a phone's Back) takes the editor off the page with neither a blur nor an Enter, and a
// résumé's rename box (useRename: the editor's header and a dashboard card) saves on those two only: the name just
// typed was lost without a word and the résumé kept its old one. A job's fields, an issue's summary and the project
// settings already save what was typed as their page goes (useCommitOnUnmount). Pinned: so does the rename box, once.
// The real Editor page over the real store (180-ui-b3-editor-mount), and the real card. Fictional people.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { prepare, finish, openEditor, settle, loadModule, elements, reactProps, attr, text, NAME } from './180-ui-b3-editor-mount.mjs';
import { mount } from './fake-dom.mjs';

before(prepare);
after(finish);

const TYPED = 'Data Analyst CV';

describe('the editor header’s rename box', () => {
  /** The résumé's name after: the box opened, TYPED typed in it, `key` pressed (if any), then Back to the dashboard. */
  async function nameAfterBack({ typed = TYPED, key } = {}) {
    const t = await openEditor();
    const box = () => t.all().find((el) => el.tagName === 'INPUT' && attr(el, 'aria-label') === 'Résumé name');
    try {
      t.call(t.all().find((el) => el.tagName === 'BUTTON' && attr(el, 'title') === 'Rename resume'), 'onClick');
      if (typed !== null) t.call(box(), 'onChange', { target: { value: typed } });
      if (key) t.call(box(), 'onKeyDown', { key });
      t.act(() => t.live.navigate('/')); // the page goes as Back takes it: no blur, no Enter
      await settle();
      await settle();
      assert.ok(t.all().some((el) => text(el) === 'THE DASHBOARD'), 'the dashboard shows');
      return t.store().appState.resumes.find((r) => r.id === t.id).name;
    } finally { await t.close(); }
  }

  it('a name typed and left with Back is saved', async () => {
    assert.equal(await nameAfterBack(), TYPED, `before: the résumé was still called "${NAME}"`);
  });

  it('saved with Enter it stays saved; escaped, emptied or left untouched, the name is kept (the control)', async () => {
    assert.equal(await nameAfterBack({ key: 'Enter' }), TYPED);
    assert.equal(await nameAfterBack({ key: 'Escape' }), NAME);
    assert.equal(await nameAfterBack({ typed: '   ' }), NAME);
    assert.equal(await nameAfterBack({ typed: null }), NAME);
  });
});

describe('a dashboard card’s rename box', () => {
  /** What the card wrote: renamed to TYPED, `key` pressed (if any), and the dashboard left with Back. */
  async function writtenOnBack(key) {
    const { ResumeCard } = await loadModule('/src/components/ResumeCard.jsx');
    const renames = [];
    const resume = { id: 'resume_x', name: 'Old name', updatedAt: 1, settings: {}, sections: [], personal: {} };
    const view = mount(ResumeCard, { resume, onOpen() {}, onDuplicate() {}, onDelete() {}, onRename: (id, name) => renames.push([id, name]) });
    const all = () => [...elements(view.container)];
    const call = (el, name, event) => view.act(() => reactProps(el)[name]({ preventDefault() {}, stopPropagation() {}, target: el, currentTarget: el, ...event }));
    const box = () => all().find((el) => el.tagName === 'INPUT');
    try {
      call(all().find((el) => attr(el, 'title') === 'Rename'), 'onClick');
      call(box(), 'onChange', { target: { value: TYPED } });
      if (key) call(box(), 'onKeyDown', { key });
    } finally { await view.unmount(); }
    return renames;
  }

  it('a name typed and left with Back is saved, once', async () => {
    assert.deepEqual(await writtenOnBack(), [['resume_x', TYPED]]);
  });

  it('saved with Enter it is not saved again; escaped, it is not saved (the control)', async () => {
    assert.deepEqual(await writtenOnBack('Enter'), [['resume_x', TYPED]]);
    assert.deepEqual(await writtenOnBack('Escape'), []);
  });
});

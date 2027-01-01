// A description aligned left with the editor's own button, in a section whose Alignment is Center, prints at the left:
// a block the editor aligned keeps its own alignment (PdfRichText, descriptionToParagraphs). Opened again, the field
// showed it without that alignment, as the sanitizer writes center, right and justify but not left, and the next letter
// typed saved it so: the bullets jumped to the centre of the page (sanitizeRichText, alignAttr). Pinned: typing in it
// does not move it. Fictional text.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule, resume, experience, render, read, itemsWith } from './harness.mjs';
import { mount, elements, reactProps, withInnerHtml } from './fake-dom.mjs';

before(async () => { await setup(); withInnerHtml(); });
after(teardown);

/** What is saved once `value`'s field is opened and a full stop typed after "Led the team". */
async function typedIn(value) {
  const { default: RichTextEditor } = await loadModule('/src/components/RichTextEditor.jsx');
  const stored = [];
  const view = mount(RichTextEditor, { label: 'Description', value, onChange: (v) => stored.push(v) });
  const box = [...elements(view.container)].find((el) => el.getAttribute('role') === 'textbox');
  try {
    box.innerHTML = box.innerHTML.replace('Led the team', 'Led the team.');
    view.act(() => reactProps(box).onInput({}));
    return stored.at(-1);
  } finally { await view.unmount(); }
}

/** How far from the page's left edge "Led the team" prints, in a centred section, pt. */
async function leftOf(description) {
  const pages = await read(await render(resume({ sections: [experience([{ description }], { alignment: 'center' })] })));
  return Math.round(itemsWith(pages, 'Led the team')[0].x);
}

describe('a description aligned in the editor, opened again and typed in', () => {
  for (const [what, html] of [
    ['a paragraph', '<p style="text-align: left;">Led the team</p>'],
    ['a bullet', '<ul><li style="text-align: left;">Led the team</li></ul>'],
  ]) {
    it(`${what} aligned left in a centred section stays at the left`, async () => {
      const saved = await typedIn(html);
      assert.match(saved, /Led the team\./);
      assert.equal(await leftOf(saved), await leftOf(html), saved);
    });
  }

  it('one aligned right stays right; one the editor did not align goes on following its section (the control)', async () => {
    const { parseRichText } = await loadModule('/src/utils/richText.js');
    const align = async (html) => parseRichText(await typedIn(html)).map((b) => b.align);
    assert.deepEqual(await align('<p style="text-align: right;">Led the team</p>'), ['right']);
    assert.deepEqual(await align('<p>Led the team</p>'), [null]);
    assert.ok(await leftOf('<p>Led the team</p>') > await leftOf('<p style="text-align: left;">Led the team</p>') + 50, 'centred and left are told apart');
  });
});

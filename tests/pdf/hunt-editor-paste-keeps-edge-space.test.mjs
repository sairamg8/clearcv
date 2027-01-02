// A phrase pasted into a line lost the space at its edge: " and mentored", copied from Google Docs or Word (or in
// Firefox) and pasted after "Led teams", went in as "and mentored", and the résumé read "Led teamsand mentored". The
// clipboard's HTML is sanitized as a whole paragraph, whose leading and trailing spaces are trimmed (richText.js,
// finish), and the paragraph is then unwrapped to be inserted mid-line (sanitizeForInsert). A plain-text paste of the
// same phrase kept its space. Pinned: what is pasted mid-line reads, in the line, as it did where it was copied.
// Mounted over tests/pdf/fake-dom.mjs, as 176-rich-text-block-cap is. Fictional text.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { mount, elements, reactProps, withInnerHtml } from './fake-dom.mjs';

before(async () => { await setup(); withInnerHtml(); });
after(teardown);

/** The line `left` + `right` as it reads once `data` is pasted between the two (a no-break space reads as a space). */
async function lineAfterPaste(left, data, right = '') {
  const { default: RichTextEditor } = await loadModule('/src/components/RichTextEditor.jsx');
  const { richTextToPlain } = await loadModule('/src/utils/richText.js');
  const view = mount(RichTextEditor, { label: 'Summary', value: `<p>${left}${right}</p>`, onChange() {} });
  const box = [...elements(view.container)].find((el) => el.getAttribute('role') === 'textbox');
  const inserted = [];
  view.document.execCommand = (command, ui, html) => { if (command === 'insertHTML') inserted.push(html); return true; };
  try {
    view.act(() => reactProps(box).onPaste({ clipboardData: { getData: (t) => data[t] ?? '' }, preventDefault() {} }));
    assert.equal(inserted.length, 1);
    return richTextToPlain(`<p>${left}${inserted[0]}${right}</p>`).replaceAll('\u00a0', ' ');
  } finally { await view.unmount(); }
}

// The clipboards as each program writes them, for a phrase selected inside a line.
const googleDocs = (text) => '<meta charset=\'utf-8\'><meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1">'
  + `<span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;white-space:pre;white-space:pre-wrap;">${text}</span></b>`;
const word = (before, text, after = '') => '<html xmlns:o="urn:schemas-microsoft-com:office:office">\r\n<body lang=EN-US style=\'tab-interval:.5in\'>\r\n<!--StartFragment-->'
  + `<span style='font-size:11.0pt;font-family:"Calibri",sans-serif'>${before && `<span style='mso-spacerun:yes'>${before}</span>`}${text}${after}</span><!--EndFragment-->\r\n</body>\r\n</html>`;
const firefox = (text) => `<meta http-equiv="content-type" content="text/html; charset=utf-8">${text}`;

describe('a phrase pasted into a line', () => {
  it('copied with the space before it, keeps that space', async () => {
    for (const [from, html] of [['Google Docs', googleDocs(' and mentored')], ['Word', word(' ', 'and mentored')], ['Firefox', firefox(' and mentored')]]) {
      assert.equal(await lineAfterPaste('Led teams', { 'text/html': html, 'text/plain': ' and mentored' }), 'Led teams and mentored', from);
    }
  });

  it('copied with the space after it, keeps that space', async () => {
    for (const [from, html] of [['Google Docs', googleDocs('remote ')], ['Word', word('', 'remote', ' ')], ['Firefox', firefox('remote ')]]) {
      assert.equal(await lineAfterPaste('Led ', { 'text/html': html, 'text/plain': 'remote ' }, 'teams'), 'Led remote teams', from);
    }
  });

  it('copied without one, gets none; the line breaks a Windows clipboard has around it are no space; plain text is as typed (the control)', async () => {
    for (const html of [googleDocs('work'), word('', 'work'), firefox('work')]) {
      assert.equal(await lineAfterPaste('Led team', { 'text/html': html, 'text/plain': 'work' }, 's'), 'Led teamworks');
    }
    assert.equal(await lineAfterPaste('Led teams', { 'text/plain': ' and mentored' }), 'Led teams and mentored');
  });
});

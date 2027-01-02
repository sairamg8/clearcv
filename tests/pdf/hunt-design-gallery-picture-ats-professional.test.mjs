// Design → Browse templates: "Each shows page 1 of a sample résumé in its look. Picking one applies it now."
// ATS Professional's picture was of another page than picking it prints. The picture is the sample résumé with
// the card's settings alone (TemplateThumb's lookResume), without the design's id ("the design bookkeeping
// prints nothing") and without the section layout the design sets, but both print: the id sets its dates beside
// the title, and its jobs lead with the role. So the card showed the employer first and every date at the right
// margin, and the pick printed "Role | Date" lines. A card's picture is the page its pick prints.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule, render, read, allItems } from './harness.mjs';

before(setup);
after(teardown);

/** Page 1 of the sample résumé as the gallery's card `testid` draws it, and as picking that card prints it. */
async function pictureAndPick(testid) {
  const { buildResumeFromStarter, STARTER_TEMPLATES } = await loadModule('/src/utils/starterTemplates.js');
  const { pickerCards } = await loadModule('/src/utils/templatePicker.js');
  const { withLook } = await loadModule('/src/utils/templateSwitch.js');
  const { lookResume, cardLook } = await loadModule('/src/components/TemplateThumb.jsx');
  const sample = buildResumeFromStarter(STARTER_TEMPLATES[0].id, 'look_sample');
  const card = pickerCards(sample.settings).find((c) => c.testid === testid);
  assert.ok(card, testid);
  const page1 = async (r) => (await read(await render(r))).slice(0, 1);
  return { picture: await page1(lookResume(card)), pick: await page1(withLook(sample, cardLook(card))) };
}
/** Every text of the page with its place, rounded to a point. */
const placed = ([page]) => page.items.map((t) => `${t.str}@${Math.round(t.x)},${Math.round(t.y)}`);
/** The texts on the line `needle` prints on, left to right. */
function line(pages, needle) {
  const items = allItems(pages);
  const hit = items.find((t) => t.str.includes(needle));
  assert.ok(hit, `"${needle}" prints`);
  return items.filter((t) => Math.abs(t.y - hit.y) < 2).sort((a, b) => a.x - b.x).map((t) => t.str.trim()).join(' ').replace(/\s+/g, ' ');
}

describe('a gallery card is a picture of the page its pick prints', () => {
  it('control: Harbor', async () => {
    const { picture, pick } = await pictureAndPick('preset-harbor');
    assert.deepEqual(placed(picture), placed(pick));
  });

  it('ATS Professional: the job title, a bar and the date on one line', async () => {
    const { picture, pick } = await pictureAndPick('preset-ats-professional');
    assert.equal(line(pick, 'Mar 2022'), 'Senior Software Engineer | Mar 2022 – Present', 'the page a pick prints');
    assert.equal(line(picture, 'Mar 2022'), 'Senior Software Engineer | Mar 2022 – Present', 'the card\'s picture');
  });

  it('ATS Professional: every text is where the pick prints it', async () => {
    const { picture, pick } = await pictureAndPick('preset-ats-professional');
    assert.deepEqual(placed(picture), placed(pick));
  });
});

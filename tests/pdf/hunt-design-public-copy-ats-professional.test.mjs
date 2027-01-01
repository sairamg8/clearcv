// Share a public link: the published copy of a résumé on ATS Professional printed another page than the résumé.
// The copy leaves out the design's id as "the name of the look last applied", which prints nothing
// (publicLink.js, printedSettings). ATS Professional's id does print: it sets the dates and places beside the
// title (utils/datePlacement.js) and leaves the "Name · Page 2" line off (PdfRunningHeader). So whoever opened
// the link, and downloaded its PDF, got every date at the right margin and the page line inside the job that
// crosses the page. The copy prints as the résumé does.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, experience, loadModule, render, read, allItems } from './harness.mjs';

before(setup);
after(teardown);

const LONG = `<ul>${'<li>Delivered a programme on time and under budget.</li>'.repeat(40)}</ul>`;
const cv = () => resume({
  template: 'classic',
  personal: { name: 'Casey Example', email: 'casey@example.com' },
  sections: [experience([
    { role: 'Senior Engineer', company: 'Halcyon Payments', location: 'San Francisco, CA', startDate: 'Mar 2021', endDate: '', current: true, description: LONG },
    { role: 'Developer', company: 'Quill Works', location: 'Portland, OR', startDate: 'Jul 2015', endDate: 'Feb 2021', description: LONG },
  ])],
});

/** The PDF of a résumé on the design `preset`, and the one its public page (PublicResume.jsx) shows. */
async function ownAndShared(preset) {
  const { withTemplate } = await loadModule('/src/utils/templateSwitch.js');
  const { publicSnapshot } = await loadModule('/src/utils/publicLink.js');
  const { normalizeResume } = await loadModule('/src/utils/normalizeResume.js');
  const mine = withTemplate(cv(), 'classic', preset);
  assert.equal(mine.settings.templatePreset, preset);
  const shared = normalizeResume({ ...publicSnapshot(mine), id: 'public_x', name: 'Casey Example' });
  return { own: await read(await render(mine)), shared: await read(await render(shared)) };
}

/** The gap between the end of `left` and the start of `right` where they share a line, pt; null where they do not. */
function gap(pages, left, right) {
  const items = allItems(pages);
  const a = items.find((t) => t.str.includes(left));
  const b = items.find((t) => t.str.includes(right));
  return a && b && Math.abs(a.y - b.y) < 2 ? b.x - (a.x + a.w) : null;
}
const pageLines = (pages) => pages.filter((p) => /Casey Example · Page \d/.test(p.text)).length;

describe('the public copy prints as the résumé does', () => {
  it('control: on Harbor every text is where the résumé prints it', async () => {
    const { own, shared } = await ownAndShared('harbor');
    const placed = (pages) => pages.map((p) => p.items.map((t) => `${t.str}@${Math.round(t.x)},${Math.round(t.y)}`));
    assert.deepEqual(placed(shared), placed(own));
  });

  it('on ATS Professional its dates are beside the title', async () => {
    const { own, shared } = await ownAndShared('ats-professional');
    const was = gap(own, 'Senior Engineer', 'Mar 2021');
    assert.ok(was !== null && was < 14, `on the résumé the date is ${was} pt from the title`);
    const now = gap(shared, 'Senior Engineer', 'Mar 2021');
    assert.ok(now !== null && now < 14, `on the public copy the date is ${now} pt from the title`);
  });

  it('on ATS Professional it has no page line either', async () => {
    const { own, shared } = await ownAndShared('ats-professional');
    assert.ok(own.length > 1, 'the résumé runs over a page');
    assert.equal(pageLines(own), 0, 'the résumé');
    assert.equal(pageLines(shared), 0, 'the public copy');
  });
});

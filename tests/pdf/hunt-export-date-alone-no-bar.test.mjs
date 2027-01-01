// With the dates beside the title (the ATS Professional design, or Design → Dates → Place), an entry with a date and no
// title printed a bar with nothing before it: "| Mar 2021". Word prints the date alone, as the PDF means to where the
// line has nothing on its left.
import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, section, loadModule, render, read, renderDocx, allText } from './harness.mjs';

let withTemplate;
before(async () => {
  await setup();
  ({ withTemplate } = await loadModule('/src/utils/templateSwitch.js'));
});
after(teardown);

const talks = (item) => section('custom', [{ date: 'Mar 2021', description: '<p>Spoke at a meetup.</p>', ...item }], {}, { title: 'Talks' });
const projects = (item) => section('projects', [{ startDate: 'Jan 2020', endDate: 'Mar 2021', description: '<p>Built a tool.</p>', ...item }]);
/** The same sections on the ATS Professional design, and on Classic with the dates set beside the title. */
const looks = (sections) => [
  ['ATS Professional', withTemplate(resume({ sections }), 'classic', 'ats-professional')],
  ['Classic, beside', resume({ settings: { datePlacement: 'beside' }, sections })],
];

it('prints the date of an entry with no title alone, with no bar before it', async () => {
  for (const sections of [[talks({})], [projects({})]]) {
    for (const [name, cv] of looks(sections)) {
      const word = (await renderDocx(cv)).texts.join('\n');
      assert.match(word, /Mar 2021/);
      assert.doesNotMatch(word, /\|/, `${name}, Word: ${word}`);
      const pdf = allText(await read(await render(cv)));
      assert.match(pdf, /Mar 2021/);
      assert.doesNotMatch(pdf, /\|/, `${name}, PDF: ${pdf}`);
    }
  }
});

it('control: an entry with a title keeps the bar between the title and its date', async () => {
  for (const [sections, line] of [[[talks({ title: 'City Meetup' })], /City Meetup ?\| ?Mar 2021/], [[projects({ name: 'Trail Finder' })], /Trail Finder ?\| ?Jan 2020/]]) {
    for (const [name, cv] of looks(sections)) {
      assert.match((await renderDocx(cv)).texts.join('\n'), line, name);
      assert.match(allText(await read(await render(cv))), line, name);
    }
  }
});

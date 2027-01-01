// "Currently working here" greys out the End Date and keeps the date entered, to give it back when the box is unticked
// (R4-DUX-26). The greyed picker was closed to the mouse only (pointer-events-none): Tab, or the "next field" arrow of
// a phone's keyboard, still went into its two selects, and a letter pressed there wrote over the kept date. Nothing
// showed it, as the greyed picker stays blank: unticked, "Nov 2021" came back as "Jan". Pinned: a greyed End Date
// cannot be picked in, on each entry that has one. Mounted over tests/pdf/fake-dom.mjs. Fictional data only.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { mount, elements, reactProps } from './fake-dom.mjs';
import { setup, teardown, loadModule, section } from './harness.mjs';

before(setup);
after(teardown);

const ENTRIES = [
  ['ExperienceItem', 'experience', { company: 'Brindlewood', role: 'Lampwright', startDate: 'Feb 2018', endDate: 'Nov 2021' }],
  ['EducationItem', 'education', { institution: 'Fernhollow Institute', degree: 'BA', startDate: 'Feb 2018', endDate: 'Nov 2021' }],
  ['ProjectItem', 'projects', { name: 'Quietlantern', startDate: 'Feb 2018', endDate: 'Nov 2021' }],
  ['VolunteeringItem', 'volunteering', { org: 'Marsh Wardens', role: 'Guide', startDate: 'Feb 2018', endDate: 'Nov 2021' }],
];

/** The End Date an entry holds once "Jan" is picked in its End Date's month (from the keyboard) and it is unticked. */
async function endDateAfterPick([name, type, fields], current) {
  const Item = (await loadModule('/src/components/SectionEditorEntryItems.jsx'))[name];
  let props = { item: { ...section(type, [fields]).items[0], current }, defaultOpen: true, onUpdate: (u) => { props = { ...props, item: u }; }, onRemove() {} };
  const view = mount(Item, props);
  const all = () => [...elements(view.container)];
  try {
    const month = all().find((el) => el.tagName === 'SELECT' && el.getAttribute('aria-label') === 'End Date month');
    assert.ok(month, `${name}: an End Date month`);
    // A browser gives a disabled select no focus and no change; `pointer-events: none` stops only the mouse.
    if (!reactProps(month).disabled) view.act(() => reactProps(month).onChange({ target: { value: 'Jan' } }));
    view.update(props);
    const box = all().find((el) => el.tagName === 'INPUT' && el.type === 'checkbox');
    view.act(() => reactProps(box).onChange({ target: { checked: false } }));
    return props.item.endDate;
  } finally { await view.unmount(); }
}

it('a key pressed in the greyed End Date of a current entry does not replace the date kept', async () => {
  const got = {};
  for (const entry of ENTRIES) got[entry[0]] = await endDateAfterPick(entry, true);
  assert.deepEqual(got, { ExperienceItem: 'Nov 2021', EducationItem: 'Nov 2021', ProjectItem: 'Nov 2021', VolunteeringItem: 'Nov 2021' });
});

it('the End Date of an entry that has ended is picked as before (the control)', async () => {
  for (const entry of ENTRIES) assert.equal(await endDateAfterPick(entry, false), 'Jan 2021', entry[0]);
});

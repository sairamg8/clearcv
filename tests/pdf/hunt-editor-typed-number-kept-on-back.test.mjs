// A number typed in a stepper's box (Personal Info's Header spacing, Design's sizes and spacings: useTypedNumber) is
// written on Enter or on leaving the box only, and the browser's Back takes the editor off the page with neither: the
// number that stood in the box was lost and the résumé kept the old one. An issue's story points and a column's WIP
// limit are already saved as their page goes (useCommitOnUnmount). Pinned: so is a stepper's box, once, and nothing is
// written for one escaped, untouched or already saved. The boxes are driven as 73-typed-number-fields drives them.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { mount, elements, reactProps } from './fake-dom.mjs';

before(setup);
after(teardown);

/** Mounts `component`, runs `steps` on its one text box, takes the page away as Back does, and returns what was written. */
async function written([component, props], steps) {
  const writes = [];
  const view = mount(component, { ...props, onChange: (v) => writes.push(v) });
  const input = [...elements(view.container)].find((el) => el.tagName === 'INPUT');
  input.select = () => {};
  input.blur = () => reactProps(input).onBlur({ target: input, currentTarget: input });
  const fire = (name, extra = {}) => view.act(() => reactProps(input)[name]({ target: input, currentTarget: input, preventDefault() {}, ...extra }));
  try {
    steps({
      focus: () => fire('onFocus'),
      type: (text) => { input.value = text; fire('onChange'); },
      key: (key) => fire('onKeyDown', { key }),
      leave: () => fire('onBlur'),
      writes,
    });
  } finally { await view.unmount(); }
  return writes;
}

async function steppers() {
  const { GapStepper } = await loadModule('/src/components/HeaderSpacingControls.jsx');
  const { SizeRow, NumberRow } = await loadModule('/src/components/DesignPanelShared.jsx');
  const row = { key: 'nameTitleGap', label: 'Name ↔ Title', name: 'Name to title spacing', valuePx: 4 / 3, set: false, min: 0, max: 40 };
  return {
    'Header spacing': [GapStepper, { row, onReset() {} }],
    'a Design size': [SizeRow, { label: 'Full Name', value: 24, min: 10, max: 40 }],
    'a Design spacing': [NumberRow, { label: 'Between Sections', value: 16, min: 0, max: 60, step: 1, unit: 'px' }],
  };
}

describe('a number typed in a stepper’s box', () => {
  it('and left with Back is saved, once', async () => {
    const got = {};
    for (const [name, stepper] of Object.entries(await steppers())) {
      got[name] = await written(stepper, (f) => { f.focus(); f.type('12'); assert.deepEqual(f.writes, [], 'nothing while typing'); });
    }
    assert.deepEqual(got, { 'Header spacing': [12], 'a Design size': [12], 'a Design spacing': [12] });
  });

  it('is not saved again after Enter or leaving the box; escaped or untouched, nothing is (the control)', async () => {
    for (const [name, stepper] of Object.entries(await steppers())) {
      assert.deepEqual(await written(stepper, (f) => { f.focus(); f.type('12'); f.key('Enter'); }), [12], `${name}: Enter`);
      assert.deepEqual(await written(stepper, (f) => { f.focus(); f.type('12'); f.leave(); }), [12], `${name}: left`);
      assert.deepEqual(await written(stepper, (f) => { f.focus(); f.type('12'); f.key('Escape'); }), [], `${name}: Escape`);
      assert.deepEqual(await written(stepper, (f) => { f.focus(); }), [], `${name}: untouched`);
    }
  });
});

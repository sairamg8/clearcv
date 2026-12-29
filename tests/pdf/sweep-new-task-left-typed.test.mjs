// SWEEP: a task typed in the job page's "New task" box and left without Enter (the Notes tab, a link, Back) was
// thrown away without a word, while a task's open text box, an Overview value and a board's checklist line are
// saved. It is added now as the tab goes; an added or a blank one adds nothing more. On the real TasksTab.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, createElement as h } from 'react';
import { setup, teardown, loadModule } from './harness.mjs';
import { render } from './100-r4-job-helpers.mjs';

before(setup);
after(teardown);

/** The task texts of each save made while `steps(type, enter)` ran and the tab then went. */
async function saves(steps) {
  const { TasksTab } = await loadModule('/src/components/job/TasksTab.jsx');
  const written = [];
  let stored = [{ id: 't1', text: 'Send the form', done: false }];
  const onChange = (todos) => { stored = todos; written.push(todos.map((t) => t.text)); };
  const page = await render(() => h(StrictMode, null, h(TasksTab, { todos: stored, onChange, readNow: () => stored })), {});
  const box = () => page.all().find((el) => el.getAttribute('aria-label') === 'New task');
  try {
    steps(
      (value) => page.fire(box(), 'onChange', { target: { value } }),
      () => page.fire(box(), 'onKeyDown', { key: 'Enter' }),
    );
  } finally { await page.view.unmount(); }
  return written;
}

it('a task typed and left is added once, to the tasks as stored', async () => {
  assert.deepEqual(await saves((type) => type('Call them back')), [['Send the form', 'Call them back']]);
});

it('one added with Enter is not added again, and a blank one is not added', async () => {
  assert.deepEqual(await saves((type, enter) => { type('Call them back'); enter(); }), [['Send the form', 'Call them back']]);
  assert.deepEqual(await saves((type) => type('   ')), []);
  assert.deepEqual(await saves(() => {}), []);
});

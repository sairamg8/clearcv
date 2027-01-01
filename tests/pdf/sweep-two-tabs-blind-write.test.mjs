// SWEEP-05: two tabs that save within the same few milliseconds. Each browser process writes its own copy of
// localStorage, so the later write can land without having seen the other's: B's value holds none of what A just
// wrote. A read it against its own last write, took the missing letter for one B had deleted, and dropped it from
// under the user's cursor. Each save now names the ones it was made over (`saves`), and A weighs B's against the
// newest one both had seen.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown } from './harness.mjs';
import { KEY, openTabs, storeOf, savedResume, assertConverged } from './xtab-tabs.mjs';

before(setup);
after(teardown);

/** A saves, then B saves over storage as it was before A's save: what B wrote never saw A's. */
async function blindly(t, a, b, inA, inB) {
  const seen = t.storage.getItem(KEY);
  await a.edit(inA, { race: true });
  await a.flush({ race: true });
  t.storage.map.set(KEY, seen);
  b.inbox.length = 0;
  await b.edit(inB, { race: true });
  await b.flush({ race: true });
  await t.quiesce();
}

it('a letter typed as the other tab saves stays, in both tabs and in storage', async () => {
  const t = await openTabs(2, storeOf([savedResume()]));
  try {
    const [a, b] = t.tabs;
    for (const round of [1, 2, 3]) {
      await blindly(t, a, b, (s) => s.updatePersonal('name', `${a.resume().personal.name} A`), (s) => s.updatePersonal('website', `b${round}.example`));
      const name = `Casey Example${' A'.repeat(round)}`;
      for (const tab of [a, b]) assert.deepEqual([tab.resume().personal.name, tab.resume().personal.website], [name, `b${round}.example`], `tab ${tab.name}, round ${round}`);
      assertConverged(assert, t);
    }
  } finally { await t.close(); }
});

it('a résumé made as the other tab saves is not erased', async () => {
  const t = await openTabs(2, storeOf([savedResume()]));
  try {
    const [a, b] = t.tabs;
    await blindly(t, a, b, (s) => s.createResume('Second'), (s) => s.updatePersonal('website', 'b.example'));
    for (const tab of [a, b]) assert.equal(tab.store().appState.resumes.length, 2, `tab ${tab.name}`);
    assert.equal(t.saved().resumes.length, 2);
  } finally { await t.close(); }
});

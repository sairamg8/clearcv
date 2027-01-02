// A résumé deleted offline took another device's later edit with it when that device's clock is
// behind. A deletion made offline must never remove an edit made since on another device (R8-0): that
// edit wins, and the résumé comes back. But the first sync asks the times for it — is the cloud's copy
// stamped later than the version deleted? — so an edit stamped earlier, because the other device's
// clock is a few minutes behind the one that made the version deleted, looked older than it: the
// deletion was sent, and the edit was gone from the account and listed as deleted, so the device it
// was made on dropped it too. The sync knows better: it remembers the version it last had from the
// cloud, and the copy there now is another one. A flush already decides by that, never by the clock
// (R2-004, 18-cloud-sync-stale-tab).
// The engine, its Firestore calls and the store's own updaters over one fake Firestore shared by the
// two pages.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { fakeFirestore, syncPage, syncModules, resumePath, listPath, settle } from './fake-firestore.mjs';
import { DATA_VERSION } from '../../src/utils/dataVersion.js';

let mods;
before(async () => {
  await setup();
  mods = await syncModules(loadModule);
});
after(teardown);

const cv = (id, updatedAt = 1, extra = {}) => ({ id, name: id, updatedAt, summary: 'v1', sections: [], dataVersion: DATA_VERSION, template: 'classic', settings: {}, ...extra });
const USER = { uid: 'u', email: 'casey@example.com' };
const X = 'resume_x';
const Y = 'resume_y';
/** The time on the version both devices hold: the laptop that made it has its clock ahead. */
const LAPTOP = 1_000_000;
/** The phone's clock when it edits that version, a minute later. */
const PHONE = 500_000;
const page = (cloud, state, { net = { on: true } } = {}) => syncPage(mods, cloud, state, { online: () => net.on });
const signIn = async (p) => { p.sync.start(USER); await settle(); };
const shape = (list) => list.map(({ name, summary }) => `${name} | ${summary}`).toSorted();
const cloudShape = (cloud) => shape(Object.values(cloud.resumes('u')));
const listed = (cloud) => cloud.doc(listPath('u'))?.ids ?? [];

/**
 * Laptop and phone signed in with the laptop's version of X, and Y. The laptop goes offline and deletes
 * X; the phone edits it at `at` (null: it does not). The laptop is online again, not synced yet.
 */
async function deletedOffline(at) {
  const docs = [cv(X, LAPTOP, { summary: 'LAPTOP EDIT' }), cv(Y)];
  const cloud = fakeFirestore(Object.fromEntries(docs.map((r) => [resumePath('u', r.id), r])));
  const net = { on: true };
  const laptop = page(cloud, { resumes: docs }, { net });
  const phone = page(cloud, { resumes: docs });
  await signIn(laptop);
  await signIn(phone);
  net.on = false;
  laptop.sync.start(USER); // useCloudSync's effect on the offline event
  await laptop.remove(X);
  if (at !== null) {
    await phone.change({ resumes: phone.store.state.resumes.map((r) => (r.id === X ? { ...r, summary: 'PHONE EDIT', updatedAt: at } : r)) });
    await phone.timers.fire();
    assert.equal(cloud.resumes('u')[X].summary, 'PHONE EDIT');
  }
  net.on = true;
  return { cloud, laptop };
}
const BACK = [`${X} | PHONE EDIT`, `${Y} | v1`];

describe('a deletion made offline never removes another device\'s later edit, whatever the clocks say', () => {
  it('the editing device\'s clock is behind: its edit stays in the account, and the résumé comes back', async () => {
    const { cloud, laptop } = await deletedOffline(PHONE);
    await signIn(laptop);
    await laptop.timers.fire();
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [BACK, []], 'the edit was removed from the account, and listed as deleted');
    assert.deepEqual([shape(laptop.store.state.resumes), laptop.store.state.deletedIds], [BACK, []]);
  });

  it('the same, the laptop\'s page reloaded before it was back online', async () => {
    const { cloud, laptop } = await deletedOffline(PHONE);
    const reloaded = page(cloud, JSON.parse(JSON.stringify(laptop.store.state)));
    await signIn(reloaded);
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [BACK, []]);
    assert.deepEqual(shape(reloaded.store.state.resumes), BACK);
  });

  it('both clocks right: the edit stays and the résumé comes back (a guard: R8-0)', async () => {
    const { cloud, laptop } = await deletedOffline(LAPTOP + 60_000);
    await signIn(laptop);
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [BACK, []]);
    assert.deepEqual(shape(laptop.store.state.resumes), BACK);
  });

  it('nobody edited it since: the deletion is sent (a guard)', async () => {
    const { cloud, laptop } = await deletedOffline(null);
    await signIn(laptop);
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [[`${Y} | v1`], [X]]);
    assert.deepEqual([shape(laptop.store.state.resumes), laptop.store.state.deletedIds], [[`${Y} | v1`], []]);
  });
});

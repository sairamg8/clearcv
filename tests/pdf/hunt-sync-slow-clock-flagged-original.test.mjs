// A demo account's original edited offline was dropped when another device had deleted it and this
// one's clock is behind. Such an account flags an original it deletes instead of removing it, and the
// flag is a deletion of the version it carries: a copy edited since, where the deletion was never seen,
// brings the résumé back (18-cloud-sync-deletions). But the first sync asked the times whether the copy
// here was edited since, so an edit stamped earlier than the version it was made from looked like no
// edit: the résumé left this browser, and what was typed was in no document. A résumé deleted for good
// has gone by the versions known here since R2-029, and a flush never compares times.
// The engine, its Firestore calls and the store's own updaters over one fake Firestore shared by the
// two pages.
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { fakeFirestore, syncPage, syncModules, resumePath, settle } from './fake-firestore.mjs';
import { DATA_VERSION } from '../../src/utils/dataVersion.js';

let mods;
before(async () => {
  await setup();
  mods = await syncModules(loadModule);
});
after(teardown);

const cv = (id, updatedAt = 1, extra = {}) => ({ id, name: id, updatedAt, summary: 'v1', sections: [], dataVersion: DATA_VERSION, template: 'classic', settings: {}, ...extra });
const OWNER = { uid: 'u', email: 'owner@example.com' };
const X = 'orig_x';
const Y = 'orig_y';
/** The time on the version both devices hold: the phone that made it has its clock ahead. */
const PHONE = 1_000_000;
/** The laptop's clock when it edits that version, a minute later. */
const LAPTOP = 500_000;
const page = (cloud, state, { net = { on: true } } = {}) => syncPage(mods, cloud, state, { online: () => net.on, isDemo: (u) => u.email === OWNER.email });
const signIn = async (p) => { p.sync.start(OWNER); await settle(); };
const shape = (list) => list.map(({ name, summary }) => `${name} | ${summary}`).toSorted();

/**
 * Both devices signed in with two originals. The laptop goes offline; the phone deletes X, which flags
 * it in the cloud; the laptop edits X at `at` (null: it does not), and is online again, not synced yet.
 */
async function deletedOnPhone(at) {
  const docs = [cv(X, PHONE, { keep: true, summary: 'PHONE EDIT' }), cv(Y, 1, { keep: true })];
  const cloud = fakeFirestore(Object.fromEntries(docs.map((r) => [resumePath('u', r.id), r])));
  const net = { on: true };
  const laptop = page(cloud, { resumes: docs }, { net });
  const phone = page(cloud, { resumes: docs });
  await signIn(laptop);
  await signIn(phone);
  net.on = false;
  laptop.sync.start(OWNER); // useCloudSync's effect on the offline event
  await phone.remove(X);
  await phone.timers.fire();
  assert.equal(cloud.resumes('u')[X].deleted, true, 'flagged, its content kept');
  if (at !== null) await laptop.change({ resumes: laptop.store.state.resumes.map((r) => (r.id === X ? { ...r, summary: 'LAPTOP EDIT', updatedAt: at } : r)) });
  net.on = true;
  return { cloud, laptop };
}
const inCloud = (cloud) => { const { summary, deleted } = cloud.resumes('u')[X]; return [summary, deleted]; };
const KEPT = [`${X} | LAPTOP EDIT`, `${Y} | v1`];

describe('an original edited where its deletion was never seen is kept, whatever the clocks say', () => {
  it('the editing device\'s clock is behind: the edit stays, and brings the résumé back', async () => {
    const { cloud, laptop } = await deletedOnPhone(LAPTOP);
    await signIn(laptop);
    assert.deepEqual(shape(laptop.store.state.resumes), KEPT, 'the edit just made left this browser with the résumé');
    assert.deepEqual(inCloud(cloud), ['LAPTOP EDIT', undefined], 'written whole, without the flag');
  });

  it('the same edit, the page reloaded before it was sent', async () => {
    const { cloud, laptop } = await deletedOnPhone(LAPTOP);
    const reloaded = page(cloud, JSON.parse(JSON.stringify(laptop.store.state)));
    await signIn(reloaded);
    assert.deepEqual(shape(reloaded.store.state.resumes), KEPT);
    assert.deepEqual(inCloud(cloud), ['LAPTOP EDIT', undefined]);
  });

  it('both clocks right: the edit stays (a guard)', async () => {
    const { cloud, laptop } = await deletedOnPhone(PHONE + 60_000);
    await signIn(laptop);
    assert.deepEqual([shape(laptop.store.state.resumes), inCloud(cloud)], [KEPT, ['LAPTOP EDIT', undefined]]);
  });

  it('not edited here: it goes, and stays flagged (a guard)', async () => {
    const { cloud, laptop } = await deletedOnPhone(null);
    await signIn(laptop);
    assert.deepEqual([shape(laptop.store.state.resumes), inCloud(cloud)], [[`${Y} | v1`], ['PHONE EDIT', true]]);
  });
});

// A résumé deleted just before signing out took another device's later edit with it when that device's
// clock is behind. The deletion waits in this browser for the account's next sign-in, as it should, and
// an edit made since on another device must win over it (R8-0). But signing out dropped the version the
// cloud last had of the deleted résumé, with the list that left: what is kept aside for the account
// held one only for a résumé with an unsent edit. So the next first sync had nothing but the times to
// go by, the edit stamped by the slow clock looked older than the copy deleted, and it was removed from
// the account and listed as deleted. Without the sign-out the same edit is kept
// (hunt-sync-slow-clock-deletion); the jobs keep their version since 403-h1-sync-signout-keeps-deleted-base.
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
const page = (cloud, state) => syncPage(mods, cloud, state);
const signIn = async (p) => { p.sync.start(USER); await settle(); };
const shape = (list) => list.map(({ name, summary }) => `${name} | ${summary}`).toSorted();
const cloudShape = (cloud) => shape(Object.values(cloud.resumes('u')));
const listed = (cloud) => cloud.doc(listPath('u'))?.ids ?? [];

/**
 * Laptop and phone signed in with the laptop's version of X, and Y. The laptop deletes X and signs out
 * within the pause before a flush; the phone then edits X at `at` (null: it does not).
 */
async function deletedThenSignedOut(at) {
  const docs = [cv(X, LAPTOP, { summary: 'LAPTOP EDIT' }), cv(Y)];
  const cloud = fakeFirestore(Object.fromEntries(docs.map((r) => [resumePath('u', r.id), r])));
  const laptop = page(cloud, { resumes: docs });
  const phone = page(cloud, { resumes: docs });
  await signIn(laptop);
  await signIn(phone);
  await laptop.remove(X);
  laptop.sync.start(null);
  await settle();
  await laptop.timers.fire();
  assert.deepEqual([laptop.store.state.resumes, laptop.store.state.deletedIds, cloud.resumes('u')[X].summary], [[], [X], 'LAPTOP EDIT'], 'the list left with the account; the deletion waits, not sent');
  if (at !== null) {
    await phone.change({ resumes: phone.store.state.resumes.map((r) => (r.id === X ? { ...r, summary: 'PHONE EDIT', updatedAt: at } : r)) });
    await phone.timers.fire();
    assert.equal(cloud.resumes('u')[X].summary, 'PHONE EDIT');
  }
  return { cloud, laptop };
}
const BACK = [`${X} | PHONE EDIT`, `${Y} | v1`];

describe('a deletion still unsent at sign-out never removes another device\'s later edit', () => {
  it('the editing device\'s clock is behind: at the next sign-in its edit stays, and the résumé comes back', async () => {
    const { cloud, laptop } = await deletedThenSignedOut(PHONE);
    await signIn(laptop);
    await laptop.timers.fire();
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [BACK, []], 'the edit was removed from the account, and listed as deleted');
    assert.deepEqual([shape(laptop.store.state.resumes), laptop.store.state.deletedIds], [BACK, []]);
    assert.deepEqual(laptop.store.state.stashed, {}, 'nothing is kept aside once the account is back');
  });

  it('the same, the page reloaded while signed out', async () => {
    const { cloud, laptop } = await deletedThenSignedOut(PHONE);
    const reloaded = page(cloud, JSON.parse(JSON.stringify(laptop.store.state)));
    await signIn(reloaded);
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [BACK, []]);
    assert.deepEqual(shape(reloaded.store.state.resumes), BACK);
  });

  it('both clocks right: the edit stays and the résumé comes back (a guard: R8-0)', async () => {
    const { cloud, laptop } = await deletedThenSignedOut(LAPTOP + 60_000);
    await signIn(laptop);
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [BACK, []]);
    assert.deepEqual(shape(laptop.store.state.resumes), BACK);
  });

  it('nobody edited it since: the next sign-in sends the deletion (a guard)', async () => {
    const { cloud, laptop } = await deletedThenSignedOut(null);
    await signIn(laptop);
    assert.deepEqual([cloudShape(cloud), listed(cloud)], [[`${Y} | v1`], [X]]);
    assert.deepEqual([shape(laptop.store.state.resumes), laptop.store.state.deletedIds], [[`${Y} | v1`], []]);
  });
});

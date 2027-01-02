// An upload reached the cloud, but its answer never reached the browser that sent it: the page was closed
// within that second, or the connection dropped. Another device then loaded that copy and edited it. Back on
// the first device, the sync knew only that its own copy was never confirmed and that the cloud held one it
// had never seen, and took that for an edit on both sides: the résumé went back to the older text under its
// own name, and the newer one stood beside it as "<name> (conflict copy)", on every device. The cloud's copy
// now names the versions it replaced, so one made on top of this browser's own is no conflict. Whatever the
// cloud never had, or has no proof of, is kept twice as before: a spare copy is a nuisance, a lost edit is not.
// The engine, its Firestore calls and the store's own updaters over one fake Firestore.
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
const USER = { uid: 'u', email: 'casey@example.com' };
const X = 'resume_x';
const COPY = `${X} (conflict copy)`;
const page = (cloud, state) => syncPage(mods, cloud, state);
const signIn = async (p) => { p.sync.start(USER); await settle(); };
/** Change résumé X as an edit does; the pause's flush runs unless `flush` is false. */
const edit = async (p, summary, updatedAt, { flush = true } = {}) => {
  await p.change({ resumes: p.store.state.resumes.map((r) => (r.id === X ? { ...r, summary, updatedAt } : r)) });
  if (flush) await p.timers.fire();
};
const shape = (list) => list.map(({ name, summary }) => `${name} | ${summary}`).toSorted();
const cloudShape = (cloud) => shape(Object.values(cloud.resumes('u')));
/** The page opened again: a new one over what localStorage kept of it. */
const reopened = (cloud, p) => page(cloud, JSON.parse(JSON.stringify(p.store.state)));

/** The laptop's edit (version 10) is in the cloud; the server's answer to it never comes. */
async function unanswered() {
  const cloud = fakeFirestore({ [resumePath('u', X)]: cv(X) });
  const laptop = page(cloud, { resumes: [cv(X)] });
  await signIn(laptop);
  cloud.hold.commit = new Promise(() => {});
  await edit(laptop, 'LAPTOP EDIT', 10);
  cloud.hold.commit = null;
  assert.deepEqual([cloudShape(cloud), laptop.seen.status], [[`${X} | LAPTOP EDIT`], 'syncing'], 'the cloud has it, the laptop does not know');
  return { cloud, laptop };
}
/** The phone signs in, which brings it the cloud's copy, and edits that `times` times, from version 20 on. */
async function phoneEdits(cloud, times = 1) {
  const phone = page(cloud, { resumes: [] });
  await signIn(phone);
  for (let i = 0; i < times; i += 1) await edit(phone, i === times - 1 ? 'LAPTOP EDIT, then PHONE EDIT' : `typing ${i}`, 20 + i);
  return phone;
}
const ONE = [`${X} | LAPTOP EDIT, then PHONE EDIT`];
/** Both edits kept, sorted as `shape` sorts: the laptop's under the résumé's name, the other as its conflict copy. */
const both = (laptops, others) => [`${COPY} | ${others}`, `${X} | ${laptops}`];

describe('an upload whose answer never came is no conflict', () => {
  it('the laptop was closed before the answer, and the phone edited that copy: the phone\'s loads, alone', async () => {
    const { cloud, laptop } = await unanswered();
    await phoneEdits(cloud);
    const back = reopened(cloud, laptop);
    await signIn(back);
    assert.deepEqual(shape(back.store.state.resumes), ONE, 'the older text came back under the résumé\'s name, the newer one beside it as a conflict copy');
    await back.timers.fire();
    assert.deepEqual([cloudShape(cloud), back.seen.status], [ONE, 'synced'], 'and so on every device');
  });

  it('however often the phone saved it meanwhile', async () => {
    const { cloud, laptop } = await unanswered();
    await phoneEdits(cloud, 60);
    const back = reopened(cloud, laptop);
    await signIn(back);
    assert.deepEqual([shape(back.store.state.resumes), cloudShape(cloud)], [ONE, ONE]);
  });

  it('the page stayed open and reads the account again', async () => {
    const { cloud, laptop } = await unanswered();
    await phoneEdits(cloud);
    await signIn(laptop); // back online
    assert.deepEqual([shape(laptop.store.state.resumes), cloudShape(cloud)], [ONE, ONE]);
  });
});

describe('an edit the cloud has no proof of is kept beside the other one, as before', () => {
  it('the laptop\'s edit never left it', async () => {
    const cloud = fakeFirestore({ [resumePath('u', X)]: cv(X) });
    const laptop = page(cloud, { resumes: [cv(X)] });
    await signIn(laptop);
    await edit(laptop, 'LAPTOP EDIT', 10, { flush: false });
    const phone = page(cloud, { resumes: [] });
    await signIn(phone);
    await edit(phone, 'PHONE EDIT', 20);
    const back = reopened(cloud, laptop);
    await signIn(back);
    const kept = both('LAPTOP EDIT', 'PHONE EDIT');
    assert.deepEqual([shape(back.store.state.resumes), cloudShape(cloud)], [kept, kept]);
  });

  it('the laptop typed on after the upload that was not answered', async () => {
    const { cloud, laptop } = await unanswered();
    await edit(laptop, 'LAPTOP EDIT, and more', 11, { flush: false });
    await phoneEdits(cloud);
    const back = reopened(cloud, laptop);
    await signIn(back);
    const kept = both('LAPTOP EDIT, and more', 'LAPTOP EDIT, then PHONE EDIT');
    assert.deepEqual([shape(back.store.state.resumes), cloudShape(cloud)], [kept, kept]);
  });

  it('another browser wrote its newer list over it, never having seen it', async () => {
    const { cloud, laptop } = await unanswered();
    // A list with no record of the cloud's versions (from an old build): the newer copy wins, whole.
    const old = page(cloud, { resumes: [cv(X, 30, { summary: 'OLD BROWSER' })] });
    await signIn(old);
    assert.deepEqual(cloudShape(cloud), [`${X} | OLD BROWSER`]);
    const back = reopened(cloud, laptop);
    await signIn(back);
    assert.deepEqual(shape(back.store.state.resumes), both('LAPTOP EDIT', 'OLD BROWSER'), 'the laptop holds the only copy of its edit');
  });
});

describe('the versions a copy replaced stay with the cloud\'s document', () => {
  it('the document names them, and no résumé on a page or in a conflict copy does', async () => {
    const { cloud, laptop } = await unanswered();
    const phone = await phoneEdits(cloud, 2);
    assert.deepEqual(cloud.resumes('u')[X].syncPast, [1, 10, 20]);
    await edit(laptop, 'LAPTOP EDIT, and more', 11); // both changed it: a conflict copy of the phone's
    await signIn(phone);
    const copies = await phone.sync.readCloudCopies([X]);
    assert.deepEqual(cloud.resumes('u')[X].syncPast, [1, 10, 20, 21], 'the phone\'s version goes on as the conflict copy');
    assert.equal(cloudShape(cloud).length, 2);
    const held = [...laptop.store.state.resumes, ...phone.store.state.resumes, ...copies.docs];
    assert.deepEqual([held.length, held.filter((r) => 'syncPast' in r).length], [5, 0]);
    assert.deepEqual(Object.entries(cloud.resumes('u')).filter(([, r]) => 'syncPast' in r).map(([id]) => id), [X]);
  });

  it('also when its batch was taken apart, another résumé in it refused', async () => {
    const Y = 'resume_y';
    const cloud = fakeFirestore({ [resumePath('u', X)]: cv(X), [resumePath('u', Y)]: cv(Y) });
    const laptop = page(cloud, { resumes: [cv(X), cv(Y)] });
    await signIn(laptop);
    cloud.refuse = (ops) => (ops.some(([, path]) => path === resumePath('u', Y)) ? Object.assign(new Error('refused'), { code: 'invalid-argument' }) : null);
    await laptop.change({ resumes: laptop.store.state.resumes.map((r) => ({ ...r, summary: 'LAPTOP EDIT', updatedAt: 10 })) });
    await laptop.timers.fire();
    const docs = cloud.resumes('u');
    assert.deepEqual([docs[X].updatedAt, docs[X].syncPast, docs[Y].updatedAt], [10, [1], 1]);
  });

  it('only the latest 200 are kept', async () => {
    const { cloud } = await unanswered();
    await phoneEdits(cloud, 230);
    const past = cloud.resumes('u')[X].syncPast;
    assert.deepEqual([past.length, past[0], past.at(-1)], [200, 49, 248]);
  });
});

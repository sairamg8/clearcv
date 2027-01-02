// An edit the cloud does not have yet was dropped at the next first sync when its time is earlier than
// the time on the version it was made from. The laptop's clock runs a few minutes fast, so its edit
// carries a time that the phone's clock has not reached. The phone loads that version, goes offline
// (or the page is closed within the pause before a flush) and edits the résumé: its edit is the later
// one, but is stamped earlier. Back online, the first sync sees that the cloud's copy is the very one
// this phone last had — nobody else touched it — and then let the times decide: the "newer" old copy
// replaced the edit, on the phone too, with no conflict copy and no word. A flush sends the same edit
// (it compares versions for equality only, never by clock, R2-004), so the edit was lost only when it
// had to wait. Jobs and boards had the same fault and are settled without clocks since
// 391-cycD-sync-slow-clock.
// No wrong clock is needed for a résumé held back as too large: once another device's edit of it was
// kept as a conflict copy, the next visit dropped this browser's own copy — the one the sync icon says
// is "saved in this browser" — for being older than that edit.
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
/** The time on the laptop's edit: its clock is ahead of the phone's. */
const LAPTOP = 1_000_000;
/** The phone's clock when it edits that copy, a minute later. */
const PHONE = 500_000;
const page = (cloud, state, { net = { on: true } } = {}) => syncPage(mods, cloud, state, { online: () => net.on });
const signIn = async (p) => { p.sync.start(USER); await settle(); };
/** Change résumé `id` as an edit does; the pause's flush runs unless `flush` is false. */
const edit = async (p, id, fields, updatedAt, { flush = true } = {}) => {
  await p.change({ resumes: p.store.state.resumes.map((r) => (r.id === id ? { ...r, ...fields, updatedAt } : r)) });
  if (flush) await p.timers.fire();
};
const shape = (list) => list.map(({ name, summary }) => `${name} | ${summary}`).toSorted();
const cloudShape = (cloud) => shape(Object.values(cloud.resumes('u')));
/** What localStorage kept of a page's store: a reload starts from it. */
const stored = (p) => JSON.parse(JSON.stringify(p.store.state));

/** The phone, signed in with the laptop's version of X as the cloud holds it. */
async function phoneWithLaptopsVersion() {
  const cloud = fakeFirestore({ [resumePath('u', X)]: cv(X, LAPTOP, { summary: 'LAPTOP EDIT' }) });
  const net = { on: true };
  const phone = page(cloud, { resumes: [] }, { net });
  await signIn(phone);
  assert.deepEqual(shape(phone.store.state.resumes), [`${X} | LAPTOP EDIT`]);
  return { cloud, net, phone };
}
/** Offline, the phone edits X at `at`. */
async function editedOffline(at) {
  const devices = await phoneWithLaptopsVersion();
  devices.net.on = false;
  devices.phone.sync.start(USER); // useCloudSync's effect on the offline event
  await edit(devices.phone, X, { summary: 'PHONE EDIT' }, at, { flush: false });
  devices.net.on = true;
  return devices;
}

describe('an edit that had to wait is sent whatever the clocks say', () => {
  it('made offline on a device whose clock is behind: sent once back online, and kept on the device', async () => {
    const { cloud, phone } = await editedOffline(PHONE);
    await signIn(phone);
    await phone.timers.fire();
    assert.deepEqual(shape(phone.store.state.resumes), [`${X} | PHONE EDIT`], 'the edit just made was replaced by the version it was made from');
    assert.deepEqual(cloudShape(cloud), [`${X} | PHONE EDIT`]);
  });

  it('the same edit, the page reloaded before it was sent', async () => {
    const { cloud, phone } = await editedOffline(PHONE);
    const reloaded = page(cloud, stored(phone));
    await signIn(reloaded);
    await reloaded.timers.fire();
    assert.deepEqual(shape(reloaded.store.state.resumes), [`${X} | PHONE EDIT`]);
    assert.deepEqual(cloudShape(cloud), [`${X} | PHONE EDIT`]);
  });

  it('a résumé held back as too large and edited elsewhere since: both are still here at the visit after', async () => {
    const photo = `data:image/png;base64,${'A'.repeat(1_100_000)}`;
    const cloud = fakeFirestore({ [resumePath('u', X)]: cv(X) });
    const laptop = page(cloud, { resumes: [cv(X, 2, { name: 'Edited on the laptop', personal: { photo } })], syncedUid: 'u', cloudVersions: { [X]: 1 } });
    await signIn(laptop);
    assert.deepEqual([laptop.seen.status, laptop.seen.held.map((r) => r.id)], ['stopped', [X]], '“… not synced (a large photo?) — saved in this browser”');
    const phone = page(cloud, { resumes: [] });
    await signIn(phone);
    await edit(phone, X, { summary: 'PHONE EDIT' }, 10);
    const both = ['Edited on the laptop | v1', `${COPY} | PHONE EDIT`];
    const next = page(cloud, stored(laptop));
    await signIn(next);
    assert.deepEqual(shape(next.store.state.resumes), both, 'the next visit keeps both (as since R2-004)');
    const after = page(cloud, stored(next));
    await signIn(after);
    assert.deepEqual(shape(after.store.state.resumes), both, 'the visit after dropped the copy that is only in this browser');
  });
});

describe('what the versions say already goes right (guards)', () => {
  it('the same offline edit with both clocks right: sent, with no conflict copy', async () => {
    const { cloud, phone } = await editedOffline(LAPTOP + 60_000);
    await signIn(phone);
    await phone.timers.fire();
    assert.deepEqual([shape(phone.store.state.resumes), cloudShape(cloud)], [[`${X} | PHONE EDIT`], [`${X} | PHONE EDIT`]]);
  });

  it('the same edit made online on the device whose clock is behind: the flush sends it, and the laptop loads it', async () => {
    const { cloud, phone } = await phoneWithLaptopsVersion();
    const laptop = page(cloud, { resumes: [cv(X, LAPTOP, { summary: 'LAPTOP EDIT' })], syncedUid: 'u', cloudVersions: { [X]: LAPTOP } });
    await edit(phone, X, { summary: 'PHONE EDIT' }, PHONE);
    assert.deepEqual(cloudShape(cloud), [`${X} | PHONE EDIT`]);
    await signIn(laptop); // its copy, unchanged here, carries the later time
    assert.deepEqual([shape(laptop.store.state.resumes), cloudShape(cloud)], [[`${X} | PHONE EDIT`], [`${X} | PHONE EDIT`]]);
  });
});

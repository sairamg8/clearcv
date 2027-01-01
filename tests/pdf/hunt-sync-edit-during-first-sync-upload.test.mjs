// An edit typed while a first sync's batch is on its way was written over another device's edit.
// The laptop comes back online with a résumé edited offline (Y), so its first sync has something to
// send. That sync has read the account, found the phone's newer copy of another résumé (X) and will
// load it — once the server has answered the batch, which takes seconds with a photo in it. Until
// then the laptop still shows its old X, and the user types into it. The store rightly keeps what was
// typed (R8-2), but the sync counted the phone's X as a copy this page has seen, though the store
// never took it. So the next flush found nobody else's edit in the cloud and wrote the laptop's X,
// made from the old copy, over the phone's: the phone's edit was gone from the account, and from
// every device at its next sync, with no conflict copy and no word (R2-004 says both are kept). X
// deleted in those seconds took the phone's edit with it in the same way.
// The engine, its Firestore calls and the store's own updaters over one fake Firestore shared by the
// two pages; the server's answer to the laptop's batch is held (`cloud.hold.commit`).
import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, loadModule } from './harness.mjs';
import { deferred, fakeFirestore, syncPage, syncModules, resumePath, listPath, settle } from './fake-firestore.mjs';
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
const page = (cloud, state, { net = { on: true } } = {}) => syncPage(mods, cloud, state, { online: () => net.on });
const signIn = async (p) => { p.sync.start(USER); await settle(); };
/** Change résumé `id` as an edit does; the pause's flush runs unless `flush` is false. */
const edit = async (p, id, fields, updatedAt, { flush = true } = {}) => {
  await p.change({ resumes: p.store.state.resumes.map((r) => (r.id === id ? { ...r, ...fields, updatedAt } : r)) });
  if (flush) await p.timers.fire();
};
const shape = (list) => list.map(({ name, summary }) => `${name} | ${summary}`).toSorted();
const cloudShape = (cloud) => shape(Object.values(cloud.resumes('u')));
const BOTH = [`${X} (conflict copy) | PHONE EDIT`, `${Y} | Y EDITED OFFLINE`, 'typed on the laptop | v1'];

/**
 * Laptop and phone signed in with X and Y. Offline, the laptop edits Y (then `offline(laptop)`), and
 * the phone edits X. Back online, the laptop's first sync has read the account and handed its batch
 * to the server; `answered()` lets the server's answer come, and the pause's flush run.
 */
async function laptopUploading({ offline = async () => {} } = {}) {
  const cloud = fakeFirestore({ [resumePath('u', X)]: cv(X), [resumePath('u', Y)]: cv(Y) });
  const net = { on: true };
  const laptop = page(cloud, { resumes: [cv(X), cv(Y)] }, { net });
  const phone = page(cloud, { resumes: [cv(X), cv(Y)] });
  await signIn(laptop);
  await signIn(phone);
  net.on = false;
  laptop.sync.start(USER); // useCloudSync's effect on the offline event
  await edit(laptop, Y, { summary: 'Y EDITED OFFLINE' }, 5, { flush: false });
  await offline(laptop);
  await edit(phone, X, { summary: 'PHONE EDIT' }, 10);
  net.on = true;
  const ack = deferred();
  cloud.hold.commit = ack.promise;
  await signIn(laptop); // useCloudSync's effect on the online event
  assert.deepEqual([cloud.resumes('u')[Y].summary, laptop.seen.status], ['Y EDITED OFFLINE', 'syncing'], 'the batch is with the server, its answer is not back');
  const answered = async () => {
    cloud.hold.commit = null;
    ack.resolve();
    await settle();
    await laptop.timers.fire();
  };
  return { cloud, laptop, phone, answered };
}

describe('a résumé changed while a first sync that loads another device\'s copy of it waits for its batch', () => {
  it('typed into: both are kept, the other device\'s edit as a conflict copy', async () => {
    const { cloud, laptop, phone, answered } = await laptopUploading();
    assert.equal(laptop.store.state.resumes.find((r) => r.id === X).summary, 'v1', 'the laptop still shows its old copy');
    await edit(laptop, X, { name: 'typed on the laptop' }, 20, { flush: false });
    await answered();
    assert.deepEqual(cloudShape(cloud), BOTH, 'the phone\'s edit is gone from the account: the laptop\'s old copy was written over it');
    assert.deepEqual(shape(laptop.store.state.resumes), BOTH);
    const reloaded = page(cloud, JSON.parse(JSON.stringify(phone.store.state)));
    await signIn(reloaded);
    assert.deepEqual(shape(reloaded.store.state.resumes), BOTH, 'and the phone after a reload');
  });

  it('deleted: the other device\'s newer copy is not deleted, and comes back', async () => {
    const { cloud, laptop, answered } = await laptopUploading();
    await laptop.remove(X);
    await answered();
    assert.equal(cloud.resumes('u')[X]?.summary, 'PHONE EDIT', 'an edit this page never showed was deleted with the old copy');
    assert.equal(cloud.doc(listPath('u')), undefined, 'and not put on the deletion list');
    assert.deepEqual(shape(laptop.store.state.resumes), [`${X} | PHONE EDIT`, `${Y} | Y EDITED OFFLINE`]);
    assert.deepEqual(laptop.store.state.deletedIds, []);
  });

  it('typed into a moment earlier, while still offline: both are kept (a guard: this has worked since R2-004)', async () => {
    const { cloud, laptop, answered } = await laptopUploading({
      offline: (p) => edit(p, X, { name: 'typed on the laptop' }, 20, { flush: false }),
    });
    await answered();
    assert.deepEqual(cloudShape(cloud), BOTH);
    assert.deepEqual(shape(laptop.store.state.resumes), BOTH);
  });

  it('left alone: the other device\'s copy is loaded, with no conflict copy (a guard)', async () => {
    const { cloud, laptop, answered } = await laptopUploading();
    await answered();
    assert.deepEqual(cloudShape(cloud), [`${X} | PHONE EDIT`, `${Y} | Y EDITED OFFLINE`]);
    assert.deepEqual(shape(laptop.store.state.resumes), cloudShape(cloud));
  });
});

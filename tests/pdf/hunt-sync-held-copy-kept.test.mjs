// A résumé the cloud would not take was remembered as sent, so another device's edit replaced it.
// A résumé over Firestore's 1 MiB limit, or one the server refuses, is held back: only this browser
// has it, and the sync icon says so — "… not synced (a large photo?) — saved in this browser". The
// sync still noted its version as one the cloud had (the first sync notes everything it planned to
// write, a flush everything it handed over, before the answer). Once another device edited the older
// copy in the cloud, and this tab was shown again, the copy here looked unchanged since the cloud had
// it: the other device's was loaded over it, with no conflict copy, and what was typed here was gone.
// A résumé changed on both sides keeps both (R2-004), as it does when the page is reloaded instead:
// the store's own record says rightly that the cloud never had it.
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
const BIG = `data:image/png;base64,${'A'.repeat(1_100_000)}`;
const SMALL = 'data:image/jpeg;base64,/9j/4AAQ';
/** A page on its own clock (`clock.t`, ms). */
const page = (cloud, state, clock = { t: 0 }) => syncPage(mods, cloud, state, { now: () => clock.t });
const signIn = async (p) => { p.sync.start(USER); await settle(); };
const edit = async (p, id, fields, updatedAt) => {
  await p.change({ resumes: p.store.state.resumes.map((r) => (r.id === id ? { ...r, ...fields, updatedAt } : r)) });
  await p.timers.fire();
};
const shape = (list) => list.map(({ name, summary }) => `${name} | ${summary}`).toSorted();
const BOTH = ['Edited on the laptop | v1', `${X} (conflict copy) | PHONE EDIT`];

/**
 * The laptop signs in with X and edits it with `photo`: held back. Then the phone edits the copy the
 * cloud still has. Returns the laptop's page with its clock.
 */
async function heldThenEditedElsewhere({ photo, refuse = null }) {
  const cloud = fakeFirestore({ [resumePath('u', X)]: cv(X) });
  cloud.refuse = refuse;
  const clock = { t: 0 };
  const laptop = page(cloud, { resumes: [cv(X)] }, clock);
  await signIn(laptop);
  await edit(laptop, X, { name: 'Edited on the laptop', personal: { photo } }, 5);
  assert.deepEqual([laptop.seen.status, laptop.seen.held.map((r) => r.name), cloud.resumes('u')[X].updatedAt], ['stopped', ['Edited on the laptop'], 1], 'held back: the cloud keeps the copy it had');
  return { cloud, clock, laptop };
}
const phoneEdits = async (cloud) => {
  const phone = page(cloud, { resumes: [] });
  await signIn(phone);
  await edit(phone, X, { summary: 'PHONE EDIT' }, 10);
  assert.equal(cloud.resumes('u')[X].summary, 'PHONE EDIT');
};
/** The laptop's tab shown again a minute later: the account is read again (R2-004). */
const shownAgain = async (p, clock) => { clock.t += 60_000; p.sync.shown(); await settle(); };

describe('a résumé only this browser has is not replaced by another device\'s edit', () => {
  it('held back as too large: both are kept when the tab is shown again', async () => {
    const { cloud, clock, laptop } = await heldThenEditedElsewhere({ photo: BIG });
    await shownAgain(laptop, clock); // nothing new in the cloud yet: still held, still here
    assert.deepEqual([shape(laptop.store.state.resumes), laptop.seen.status], [['Edited on the laptop | v1'], 'stopped']);
    await phoneEdits(cloud);
    await shownAgain(laptop, clock);
    assert.deepEqual(shape(laptop.store.state.resumes), BOTH, 'the only copy of the laptop\'s edit was replaced by the phone\'s');
  });

  it('refused by the server: both are kept when the tab is shown again', async () => {
    const refuse = (ops) => (ops.some(([op, , v]) => op === 'set' && v.personal?.photo) ? Object.assign(new Error('Invalid data.'), { code: 'invalid-argument' }) : null);
    const { cloud, clock, laptop } = await heldThenEditedElsewhere({ photo: SMALL, refuse });
    await phoneEdits(cloud);
    await shownAgain(laptop, clock);
    assert.deepEqual(shape(laptop.store.state.resumes), BOTH, 'the only copy of the laptop\'s edit was replaced by the phone\'s');
  });

  it('the page reloaded instead: both are kept (a guard: the store\'s record is right)', async () => {
    const { cloud, laptop } = await heldThenEditedElsewhere({ photo: BIG });
    await phoneEdits(cloud);
    const reloaded = page(cloud, JSON.parse(JSON.stringify(laptop.store.state)));
    await signIn(reloaded);
    assert.deepEqual(shape(reloaded.store.state.resumes), BOTH);
  });
});

// Which copies of each résumé this browser has seen, so the cloud sync can tell another device's
// edit from its own (R2-004). A copy's version is its `updatedAt`; clocks differ between devices,
// so versions are only ever compared for equality, never for which is later.
//
// Until R2-004 a page left open wrote its stale copy over another device's later edit: a flush
// set the whole résumé without looking at the cloud, and a first sync kept whichever copy was
// newer — the other one's edit was gone on every device, with no word. Now:
//   - a résumé changed on both sides since this browser last knew the cloud's copy keeps both:
//     this browser's copy under its id (the editor open on it is not changed under the user), and
//     the other device's as a new résumé, "<name> (conflict copy)";
//   - a copy here unchanged since then takes the cloud's newer one;
//   - one changed only here is sent, whatever the clocks say;
//   - a deletion made from a copy older than the cloud's is not sent: the newer copy comes back,
//     as a deletion made offline already did at a first sync (R8-0).
// With no version of a résumé known — a list from before this build, a résumé new here — the
// first sync decides as before (the newer copy wins).
// Plain functions, no Firebase: the engine (cloudSyncEngine.js, cloudSyncQueue.js) and the first
// sync's plan (cloudSyncPlan.js) run them; tests/pdf/18-cloud-sync-stale-tab.test.mjs drives them.
import { newId } from '@/utils/ids';

const add = (map, id, version) => {
  if (!Number.isFinite(version)) return;
  if (!map.has(id)) map.set(id, new Set());
  map.get(id).add(version);
};

/**
 * What one page knows of one account's résumés:
 *   reset()           another account, or none: forget everything
 *   base(versions)    { id: version } the store kept — the cloud's copies this browser last knew
 *                     (cloudVersions: afterSync, noteCloudVersions), of the account the list is synced with
 *   synced(list)      these copies are the cloud's now — read from it, or sent and got through
 *   held(list)        these copies were in this page's store (its own edits, another tab's save)
 *   isSynced(id, v)   the cloud is known to have held version v of `id`
 *   knows(id)         some version of `id` the cloud held is known here
 *   elsewhere(id, v)  version v of `id` was made on another device: a version the cloud held is
 *                     known here, and this one was never seen here
 */
export function createLineage() {
  const synced = new Map();
  const held = new Map();
  return {
    reset() { synced.clear(); held.clear(); },
    base(versions) {
      if (!versions || typeof versions !== 'object') return;
      for (const [id, v] of Object.entries(versions)) add(synced, id, v);
    },
    synced(list) { list.forEach((r) => add(synced, r.id, r.updatedAt)); },
    held(list) { list.forEach((r) => add(held, r.id, r.updatedAt)); },
    isSynced: (id, v) => Boolean(synced.get(id)?.has(v)),
    knows: (id) => synced.has(id),
    elsewhere: (id, v) => synced.has(id) && !synced.get(id).has(v) && !held.get(id)?.has(v),
  };
}

/**
 * The one field the sync adds to a résumé's document: the versions it replaced in the cloud, oldest first. An
 * upload can get there while its answer never reaches this browser (the page closed within that second). Its own
 * copy then read as one the cloud never had, and the edit another device made on top of it as a conflict: the
 * older text came back under the résumé's name, the newer beside it as a conflict copy. Read off every document
 * before it reaches the list (cloudSyncIo.js): the store holds a résumé as it always did.
 */
export const PAST = 'syncPast';
/** How many are kept: each pause in typing is an upload, so a long edit on the other device fits. */
const PAST_KEPT = 200;

/** The versions the cloud is known to have held of the résumé in this document: those it replaced, and its own. */
export const versionsHeld = (data) => [...(Array.isArray(data[PAST]) ? data[PAST] : []), data.updatedAt].filter(Number.isFinite).slice(-PAST_KEPT);

/**
 * `past` ({ id: versionsHeld } of the documents just read) as the documents written over them name it: only for a
 * résumé known here. What a version named there held was then seen here, or goes on as a conflict copy. One written
 * over a copy this browser knew nothing of (the newer of the two won, whole) starts anew: it is no proof of that one.
 */
export const pastKnown = (past, lineage) => Object.fromEntries(Object.entries(past).filter(([id]) => lineage.knows(id)));

/**
 * The id of the conflict copy of `doc`, the same wherever the fork is found: from the résumé's id
 * and the other device's version. Two tabs of one browser (or two devices) that read the cloud
 * before either wrote both find the same fork; each used to make its copy under a new random id,
 * and the account got two identical "(conflict copy)" résumés, on every device. Now both write
 * the one copy.
 */
export const conflictId = (doc) => (Number.isFinite(doc.updatedAt) ? `${doc.id}-conflict-${doc.updatedAt}` : newId('resume'));

/** `doc` — another device's copy — as a new résumé of its own: "<name> (conflict copy)", no original. */
export function conflictCopy(doc, id = conflictId(doc)) {
  const { keep: _keep, deleted: _deleted, restoredAt: _restoredAt, ...rest } = doc;
  return { ...rest, id, name: `${doc.name || 'Untitled Resume'} (conflict copy)` };
}

/**
 * A first sync's résumés here (`local`) against the account's live copies (`docs`: not deleted,
 * not left out of the merge), by what `lineage` knows and the versions these copies replaced (`past`:
 * { id: versionsHeld }). Returns { pulled, ours, copies }:
 *   pulled  ids whose copy here is one the cloud had: the cloud's newer copy is loaded, whatever
 *           the clocks say
 *   ours    ids changed here since the cloud had them: the copy here is kept and written, whatever
 *           the clocks say
 *   copies  the cloud's copies of those changed there too, as new résumés (conflictCopy)
 */
export function sortOut(local, docs, lineage, past = {}, copyId = conflictId) {
  const here = new Map(local.filter(Boolean).map((r) => [r.id, r]));
  const pulled = new Set();
  const ours = new Set();
  const copies = [];
  for (const doc of docs) {
    const mine = here.get(doc.id);
    if (!mine || mine.updatedAt === doc.updatedAt || !lineage.knows(doc.id)) continue;
    const theirs = lineage.elsewhere(doc.id, doc.updatedAt);
    // Sent from here with no answer, and then replaced: the cloud's copy was made on top of this one.
    const replaced = theirs && Boolean(past[doc.id]?.includes(mine.updatedAt));
    if (replaced || lineage.isSynced(doc.id, mine.updatedAt)) {
      if (theirs) pulled.add(doc.id);
    } else if (theirs) {
      ours.add(doc.id);
      copies.push(conflictCopy(doc, copyId(doc)));
    } else if (Number.isFinite(mine.updatedAt)) {
      // The cloud still has a copy known here, and the one here is an edit it never had. The times
      // used to decide: an edit stamped by a slow clock was replaced by the copy it was made from.
      ours.add(doc.id);
    }
  }
  return { pulled, ours, copies };
}

/**
 * The cloud's copies (`docs`) a first sync was to load (its `merged` list has them) that the store never
 * took, as { id: version }: their résumés were typed in, deleted or put back here (`current`) since the plan
 * read the list (`snapshot`), and afterSync leaves those as they are. Nobody here has seen such a copy, so
 * the version is the one the change was made from: the cloud's as the store last knew it (`versions`), else
 * the snapshot's, else 0, no copy's. The change's own flush then finds the cloud's copy to be another device's.
 */
export function neverTaken({ docs, snapshot, merged, current, versions }) {
  const [was, planned, now] = [snapshot, merged, current].map((list) => new Map(list.map((r) => [r.id, r.updatedAt])));
  return Object.fromEntries(docs
    .filter(({ id, updatedAt: v }) => planned.get(id) === v && was.get(id) !== now.get(id) && was.get(id) !== v && now.get(id) !== v)
    .map(({ id }) => [id, versions?.[id] ?? was.get(id) ?? 0]));
}

/**
 * One flush against the server's copies of what it sends (`docs`: those that exist). Returns
 *   writes   `writes` — each still written: a copy made on another device goes on as a new résumé
 *   copies   those copies (conflictCopy): written in the same batch, and added to the store
 *   deletes  `deletes` without those whose cloud copy was made on another device
 *   back     those cloud copies: not deleted — put back in the store
 * A flagged copy (a demo account's deleted original) or none at all is nobody's edit: as before.
 */
export function checkFlush({ writes, deletes, docs, lineage, copyId = conflictId }) {
  const cloud = new Map(docs.filter((d) => d && !d.deleted).map((d) => [d.id, d]));
  const theirs = (id, mine) => {
    const doc = cloud.get(id);
    return doc && doc.updatedAt !== mine && lineage.elsewhere(id, doc.updatedAt) ? doc : null;
  };
  const copies = writes.map((r) => theirs(r.id, r.updatedAt)).filter(Boolean).map((doc) => conflictCopy(doc, copyId(doc)));
  const back = deletes.map((id) => theirs(id, undefined)).filter(Boolean);
  const kept = new Set(back.map((d) => d.id));
  return { writes, copies, deletes: deletes.filter((id) => !kept.has(id)), back };
}

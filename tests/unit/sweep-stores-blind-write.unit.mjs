// SWEEP-25: two tabs that write their boards or jobs within the same few milliseconds. The later write lands without
// having seen the other's (each browser process has its own copy of localStorage), and the tab it covered took the
// missing issue or job for one deleted there. Each save now names the ones it was made over (saveChain.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshStorage, openTab, savedBoards, settle } from './board-store-harness.mjs';
import { saveChain, unsigned } from '../../src/utils/saveChain.js';
import { keepUnsaved } from '../../src/utils/unsavedJobs.js';
import { BOARDS_KEY } from '../../src/constants/boards.js';

test('an issue made in each of two tabs at once: both stay, in storage and in both tabs, each with a number of its own', async () => {
  const storage = freshStorage();
  const [A, B] = [await openTab(storage), await openTab(storage)];
  A.open();
  B.open();
  const board = A.run(() => A.store().addBoard({ title: 'Shared', key: 'SHR' }));
  await settle();
  for (const round of [1, 2, 3]) {
    const seen = storage.getItem(BOARDS_KEY);
    A.run(() => A.store().addIssue(board.id, { title: `A${round}` }));
    const windows = storage.windows;
    storage.windows = new Set(); // B hears nothing of A's save, and writes over storage as it was before it
    storage.map.set(BOARDS_KEY, seen);
    storage.windows = windows;
    B.run(() => B.store().addIssue(board.id, { title: `B${round}` }));
    await settle();
    await settle();
    const want = Array.from({ length: round }, (_, i) => [`A${i + 1}`, `B${i + 1}`]).flat().sort();
    for (const [where, boards] of [['storage', savedBoards(storage)], ['tab A', A.boards()], ['tab B', B.boards()]]) {
      const { issues } = boards.find((b) => b.id === board.id);
      assert.deepEqual(issues.map((i) => i.title).sort(), want, `${where}, round ${round}`);
      assert.equal(new Set(issues.map((i) => i.number)).size, issues.length, `${where}: a number for each`);
    }
  }
});

test('the chain: a list weighed against the newest save both tabs had seen; the same list is the same save', () => {
  const [a, b] = [saveChain(), saveChain()];
  const body = (jobs) => JSON.stringify({ jobs });
  const start = [{ id: '1' }];
  const first = a.sign(body(start), null);
  a.held(first, start);
  b.held(first, start);
  const mine = [...start, { id: 'mine' }];
  a.held(a.sign(body(mine), first), mine);
  const theirs = [...start, { id: 'theirs' }];
  const blind = b.sign(body(theirs), first);
  assert.equal(a.seen(blind), start);
  assert.deepEqual(keepUnsaved([start[0], { id: 'theirs' }], mine, a.seen(blind)).map((j) => j.id), ['1', 'theirs', 'mine']);
  assert.equal(a.seen('{"jobs":[]}'), null, 'an older build’s save names none');
  assert.equal(unsigned(blind), body(theirs));
  b.held(blind, theirs);
  assert.equal(b.sign(body(theirs), blind), blind);
});

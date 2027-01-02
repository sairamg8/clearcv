// HUNT boards: "cafe" typed in the top bar's search did not find the issue "Réserver le café", nor "ete" in the Projects
// list the project "Été 2027": both compared the letters as they are, where a project's own search and the Job Tracker's
// set accents aside. Pinned: the three find the same words, with the accent typed or not, and what they found before.
// The real Projects page and board store over tests/pdf/fake-dom.mjs, loaded through Vite. Fictional data only.
// Run: node --test tests/pdf/hunt-boards-search-accents.test.mjs
import { before, after, afterEach, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { setup, teardown, loadModule } from './harness.mjs';
import { mount, elements, reactProps } from './fake-dom.mjs';
import { patchFakeDom, ev } from '../unit/ui-dom-harness.mjs';
import { KEY, col, issue, project } from './104-r5-brd-helpers.mjs';

let Boards;
let store;
let searchWorkspace;
before(async () => {
  await setup();
  patchFakeDom();
  ({ Boards } = await loadModule('/src/pages/Boards.jsx'));
  store = await loadModule('/src/hooks/useBoardStore.js');
  ({ searchWorkspace } = await loadModule('/src/utils/workspaceSearch.js'));
});
after(teardown);
afterEach(() => { delete globalThis.localStorage; });

const SUMMER = project({
  id: 'p1', key: 'ETE', title: 'Été 2027', columns: [col('c1', 'To Do')], nextNumber: 4,
  issues: [issue('i1', 1, 'Réserver le café', 'c1'), issue('i2', 2, 'Cafe chairs', 'c1'), issue('i3', 3, 'Buy paint', 'c1')],
});
const HOME = project({ id: 'p2', key: 'HOME', title: 'Home jobs', columns: [col('c3', 'To Do')], issues: [], nextNumber: 1 });

const found = (query) => searchWorkspace([SUMMER, HOME], query).map((hit) => hit.title);

/** The names of the projects the Projects page lists with `query` typed in its search. */
async function listed(query) {
  const entries = new Map([[KEY, JSON.stringify({ boards: [SUMMER, HOME], dataVersion: 2 })]]);
  globalThis.localStorage = {
    get length() { return entries.size; }, key: (i) => [...entries.keys()][i] ?? null,
    getItem: (k) => entries.get(k) ?? null, setItem: (k, v) => entries.set(k, String(v)), removeItem: (k) => entries.delete(k),
  };
  store._resetBoardStoreForTest();
  store.subscribe(() => {});
  const view = mount(() => h(MemoryRouter, { initialEntries: ['/boards'] }, h(Boards)), {});
  try {
    const all = () => [...elements(view.document.body)];
    const box = all().find((el) => el.tagName === 'INPUT' && el.getAttribute('aria-label') === 'Search projects');
    assert.ok(box, 'the page has its search');
    view.act(() => reactProps(box).onChange(ev({ target: { value: query } })));
    const rows = all().filter((el) => el.tagName === 'TR').map((el) => el.textContent);
    return ['Été 2027', 'Home jobs'].filter((name) => rows.some((row) => row.includes(name)));
  } finally {
    await view.unmount();
  }
}

it('the top bar finds an issue and a project by a word typed without its accent', () => {
  assert.deepEqual(found('cafe'), ['Réserver le café', 'Cafe chairs'], 'before: only the one spelled without it');
  assert.deepEqual(found('reserver cafe'), ['Réserver le café']);
  assert.deepEqual(found('été'), ['Été 2027', 'Réserver le café', 'Cafe chairs', 'Buy paint'], 'the project, then its issues by their key ETE-…');
});

it('the Projects list finds a project by its name typed without the accent', async () => {
  assert.deepEqual(await listed('ete 2027'), ['Été 2027'], 'before: no project');
});

it('a word typed with its accent, a key and a plain name are found as before', async () => {
  assert.deepEqual(found('Réserver'), ['Réserver le café']);
  assert.deepEqual(found('ete 3'), ['Buy paint']);
  assert.deepEqual(found('home'), ['Home jobs']);
  assert.deepEqual(found('garden'), []);
  assert.deepEqual(await listed('Été 2027'), ['Été 2027']);
  assert.deepEqual(await listed('home'), ['Home jobs']);
  assert.deepEqual(await listed(''), ['Été 2027', 'Home jobs']);
});

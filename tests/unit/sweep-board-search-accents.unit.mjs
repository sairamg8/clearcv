// SWEEP: a project's search found "Zürich trip" for neither "zurich" nor "trip zürich", where the Job Tracker's finds a
// job by both: every word typed is looked for now, in any order, accents and case aside, in the key, the title and the text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterIssues } from '../../src/utils/boardQuery.js';

const issue = (id, number, title, description = '') => ({ id, number, title, description, type: 'task', columnId: 'c1', labelIds: [], epicId: null, due: '' });
const board = {
  id: 'b', key: 'LIFE', columns: [{ id: 'c1', title: 'To Do', category: 'todo' }], labels: [], sprints: [],
  issues: [issue('trip', 12, 'Zürich trip', '<p>Book the <b>Café</b></p>'), issue('tap', 13, 'Fix the tap')],
};
const found = (text) => filterIssues(board, { text }).map((i) => i.id);

test('accents aside, both ways', () => {
  for (const text of ['zurich', 'ZÜRICH', 'Zu\u0308rich', 'cafe']) assert.deepEqual(found(text), ['trip'], text);
});

test('every word, in any order and across the key, title and description', () => {
  assert.deepEqual(found('trip zürich'), ['trip']);
  assert.deepEqual(found('life-12 café'), ['trip']);
  assert.deepEqual(found('trip tap'), [], 'both words in one issue');
  assert.deepEqual(found('  '), ['trip', 'tap']);
});

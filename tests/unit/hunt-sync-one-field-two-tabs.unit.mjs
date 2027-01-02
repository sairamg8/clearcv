// The same field typed in two tabs at the very same moment held the letters of both: "Designer" and "Engineer" came out
// as "EDnegs…", because two changes at one place were put side by side, save after save. And every value was merged as a
// text, so a due date or a priority changed in both tabs became one nobody had picked (1 November and 15 October gave
// 15 November). Run: yarn test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeResume } from '../../src/utils/mergeResume.js';

/** What both tabs hold of one value once `first` and then `second` changed it from `base`. */
function merged(base, first, second) {
  const mk = (v, at) => ({ id: 'r', updatedAt: at, v });
  const out = mergeResume(mk(base, 10), mk(first, 20), mk(second, 30)).v;
  assert.equal(mergeResume(mk(base, 10), mk(second, 30), mk(first, 20)).v, out, 'the two tabs end on the same value');
  return out;
}

test('two words typed letter by letter at the same place: the field holds one of them, never the letters of both', () => {
  let field = '';
  for (let i = 0; i < 8; i += 1) field = merged(field, field + 'Engineer'[i], field + 'Designer'[i]);
  assert.equal(field, 'Designer', 'the one typed last');
  assert.equal(merged('Senior ', 'Senior Engineer', 'Senior Designer'), 'Senior Designer');
  assert.equal(merged('Casey Exam', 'Casey Example', 'Casey Examiner'), 'Casey Examiner', 'the end of one word');
});

test('a date, a choice, an id and a colour changed in both tabs is the later one whole', () => {
  assert.equal(merged('2026-10-01', '2026-10-15', '2026-11-01'), '2026-11-01');
  assert.equal(merged('high', 'highest', 'low'), 'low');
  assert.equal(merged('lowest', 'low', 'highest'), 'highest');
  assert.equal(merged('col_1a2b3c', 'col_9a2b3c', 'col_1a2b3d'), 'col_1a2b3d');
  assert.equal(merged('#173754', '#273754', '#173755'), '#173755');
});

test('control: whole words at one place, and changes in different parts of a text, are both kept', () => {
  assert.equal(merged('Hello', 'Hello A', 'Hello B'), 'Hello A B');
  assert.equal(merged('Casey Example', 'Dr. Casey Example', 'Casey Example Jr.'), 'Dr. Casey Example Jr.');
  assert.equal(merged('one two three', 'ONE two three', 'one two THREE'), 'ONE two THREE');
});

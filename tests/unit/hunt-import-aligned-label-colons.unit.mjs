// A résumé that lines its labels up with blanks before the colon ("Email         : casey@example.com", a habit of typed
// and Word résumés) had those blanks read as a column: "Email" and ": casey@example.com" were two fields. The email, the
// phone and the place came in empty, their values went to "Additional Information" behind a stray colon, and
// "Languages     : Python, Go" gave two skills, "Languages" and ": Python, Go". One blank before the colon reads right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const resumeWith = (gap) => resumeFromText(`Casey Example
Email${gap}: casey@example.com
Phone${gap}: (503) 555-0142
Location${gap}: Portland, OR

SKILLS
Languages${gap}: Python, Go
Databases${gap}: MySQL, Redis`);

const readsRight = (r) => {
  const { name, email, phone, location } = r.personal;
  assert.deepEqual({ name, email, phone, location }, {
    name: 'Casey Example', email: 'casey@example.com', phone: '(503) 555-0142', location: 'Portland, OR',
  });
  assert.deepEqual(r.sections.map((s) => s.title), ['Skills'], 'nothing is left over for "Additional Information"');
  assert.deepEqual(r.sections[0].items.map((i) => [i.category, i.skills]), [['Languages', 'Python, Go'], ['Databases', 'MySQL, Redis']]);
};

test('labels lined up with blanks before their colon keep their values', () => {
  readsRight(resumeWith('         '));
});

test('and so do labels lined up with a tab before it', () => {
  readsRight(resumeWith('\t'));
});

test('one blank, or none, before the colon reads as it did', () => {
  readsRight(resumeWith(' '));
  readsRight(resumeWith(''));
});

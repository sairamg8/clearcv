// The Sidebar's side column prints each skill category in capitals, so a résumé exported there and imported again had
// "LANGUAGES" where its owner had typed "Languages".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';
import { skillCategory } from '../../src/utils/skills.js';

const SKILLS = ['Python, Go', 'Git, Docker', 'Figma, Sketch', 'Jenkins, Argo'];
const categories = (names) => resumeFromText(`Casey Example\ncasey@example.com\n\nSKILLS\n${names.map((n, i) => `${n}: ${SKILLS[i]}`).join('\n')}`)
  .sections.find((s) => s.type === 'skills').items.map((i) => i.category);
const printed = (names) => names.map((n) => skillCategory(n, { sideColumn: true }));

test('the categories the Sidebar printed in capitals come back in a readable case', () => {
  const typed = ['Languages', 'Tools & Platforms', 'Data Science', 'Front-End Development'];
  assert.deepEqual(categories(printed(typed)), typed);
  assert.deepEqual(categories(['TOOLS']), ['Tools']);
});

test('an abbreviation among them stays one', () => {
  const typed = ['AWS', 'SQL Databases', 'CI/CD', 'UI/UX Design'];
  assert.deepEqual(categories(printed(typed)), typed);
  const more = ['Web APIs', 'DevOps and QA', 'SaaS', 'HTML5'];
  assert.deepEqual(categories(printed(more)), more);
});

test('categories typed with one in capitals among others stay as typed', () => {
  for (const typed of [['LANGUAGES', 'Tools'], ['Languages', 'AWS', 'CI/CD'], ['Languages', 'Tools']]) assert.deepEqual(categories(typed), typed);
});

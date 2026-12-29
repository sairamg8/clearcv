// SWEEP: "What a parser reads" drew every field of ATS Professional's and the Workday copy's jobs in amber, "a parser has
// to split it out", though a bar or a label tells where each one ends: those two are the lines every reader tried, and
// Workday in the live trials (docs/ats/live-portal-results.md), read whole. A comma still is no such mark.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jobFields } from '../../src/utils/parserText.js';

const job = { role: 'Senior Engineer', company: 'Halcyon Payments', location: 'Austin, TX', startDate: '2021-03', current: true };
const read = (...lines) => jobFields([lines], [job], { marks: true })[0];

test('fields beside each other with a bar between them are marked', () => {
  assert.deepEqual(read(['Senior Engineer | Mar 2021 – Present'], ['Halcyon Payments | Austin, TX']),
    { title: 'marked', company: 'marked', dates: 'marked', location: 'marked' });
});

test('the application copy\'s labels mark theirs, the rest being fields of their own', () => {
  assert.deepEqual(read(['Employer: Halcyon Payments', 'Mar 2021 – Present'], ['Job Title: Senior Engineer', 'Austin, TX']),
    { title: 'marked', company: 'marked', dates: 'own', location: 'own' });
});

test('a comma, or a part that holds more than the field, is still text to split (the guard)', () => {
  assert.deepEqual(read(['Senior Engineer, Halcyon Payments', 'Mar 2021 – Present'], ['Austin, TX']),
    { title: 'joined', company: 'joined', dates: 'own', location: 'own' });
  assert.equal(read(['Senior Engineer at Halcyon Payments | Mar 2021 – Present']).title, 'joined');
});

test('without `marks` the reader answers as before', () => {
  assert.equal(jobFields([[['Senior Engineer | Mar 2021 – Present'], ['Halcyon Payments']]], [job])[0].title, 'joined');
});

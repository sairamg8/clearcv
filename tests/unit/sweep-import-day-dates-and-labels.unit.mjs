// SWEEP-01: typed résumés the text import misread.
// - A date with its day ("15 January 2019", "January 15, 2019", "15.01.2019") was no date: its first half became
//   the job's role and the rest its description.
// - "Dates: …", "Duration: …" under a job, and "Issued Jan 2020" under a certificate, became an entry of their own.
// - "Employer: Acme | London | Jan 2019 – Mar 2021" put the city into the company's name.
// - "Company: Acme" over "Role: Engineer" kept both labels in the fields.
// - A Markdown link to ".../Foo_(bar)" lost its last bracket.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownLines, readDateRange, resumeFromText } from '../../src/utils/importText.js';

const HEAD = 'Alice Example\nalice@example.org | +1 206 555 0100\n\n';
const items = (type, text) => resumeFromText(HEAD + text).sections.filter((s) => s.type === type).flatMap((s) => s.items);
const job = (j) => [j.company, j.role, j.location, j.startDate, j.current ? 'Present' : j.endDate];

test('a date keeps its day, as written', () => {
  for (const [from, to] of [['15 January 2019', '31 March 2021'], ['January 15, 2019', 'March 31, 2021'], ['Jan 3rd, 2019', '1st Mar 2021'], ['15.01.2019', '31.03.2021']]) {
    const d = readDateRange(`${from} - ${to}`);
    assert.deepEqual(d && [d.start, d.end], [from, to]);
    assert.deepEqual(items('experience', `EXPERIENCE\nAcme Corp | ${from} - ${to}\nEngineer\n- Built things`).map(job), [['Acme Corp', 'Engineer', '', from, to]]);
  }
  assert.equal(readDateRange('32 January 2019'), null);
  assert.equal(readDateRange('Version 1.2.2019'), null);
});

test('labelled dates belong to the job over them', () => {
  const text = 'EXPERIENCE\nEmployer: Acme Corp\nJob Title: Engineer\nDates: Jan 2019 - Mar 2021\n- Built things\n\nEmployer: Beta\nJob Title: Analyst\nDates: Jan 2016 - Mar 2018\n- Counted things';
  assert.deepEqual(items('experience', text).map(job), [['Acme Corp', 'Engineer', '', 'Jan 2019', 'Mar 2021'], ['Beta', 'Analyst', '', 'Jan 2016', 'Mar 2018']]);
  assert.deepEqual(items('experience', 'EXPERIENCE\nAcme Corp\nSoftware Engineer\nDuration: Jan 2019 - Mar 2021\n- Built things').map(job), [['Acme Corp', 'Software Engineer', '', 'Jan 2019', 'Mar 2021']]);
});

test('typed labels beside pipes, and Company / Role labels, are the job’s fields', () => {
  assert.deepEqual(items('experience', 'EXPERIENCE\nEmployer: Acme Corp | London | Jan 2019 - Mar 2021\nJob Title: Engineer\n- Built things').map(job), [['Acme Corp', 'Engineer', 'London', 'Jan 2019', 'Mar 2021']]);
  assert.deepEqual(items('experience', 'EXPERIENCE\nJob Title: Engineer | Acme Corp | 2019 - 2021\n- Built things').map(job), [['Acme Corp', 'Engineer', '', '2019', '2021']]);
  assert.deepEqual(items('experience', 'EXPERIENCE\nPosition: Engineer\nCompany: Acme Corp\nPeriod: 05/2019 - Present\nLocation: Leeds, UK\n- Built things').map(job), [['Acme Corp', 'Engineer', 'Leeds, UK', '05/2019', 'Present']]);
  // A label in a job's own text stays there.
  const [first] = items('experience', 'EXPERIENCE\nAcme Corp | 2019 - 2021\nEngineer\nRole: led the migration to the new store.\n- Built things');
  assert.match(first.description, /Role: led the migration/);
});

test('a certificate’s issue and expiry dates under its name are its own', () => {
  const [cert] = items('certifications', 'CERTIFICATIONS\nPMP\nIssued Jan 2020 · Expires Jan 2023');
  assert.deepEqual([cert.name, cert.date, cert.expiry], ['PMP', 'Jan 2020', 'Jan 2023']);
});

test('a link address with a pair of brackets keeps both', () => {
  const url = 'https://en.wikipedia.org/wiki/Foo_(bar)';
  const [line] = markdownLines(`See [Foo](${url}) and [more](https://example.org).`);
  assert.deepEqual(line.links.map((l) => l.url), [url, 'https://example.org']);
  // One that is never closed ends at the first bracket, as before.
  assert.equal(markdownLines('[a](https://example.org/x(y) then text')[0].links[0].url, 'https://example.org/x(y');
});

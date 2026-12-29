// SWEEP-08: résumés made elsewhere that the text import misread. Columns set apart with blanks merged two jobs; "Personal
// details" over "Name: Anna Schmidt" named the résumé "Personal details"; "Projects" in Title Case under a skills list
// became a skill; "Full-time" became the employer; "B.Tech from X with 78% in 2023" merged three schools; "References
// available upon request" became the volunteering post's organisation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';
import { blankColumns, employmentTypes } from '../../src/utils/importForeign.js';

const read = (text) => {
  const r = resumeFromText(text);
  return { r, of: (type) => r.sections.filter((s) => s.type === type).flatMap((s) => s.items) };
};
const job = (j) => [j.company, j.role, j.location, j.startDate, j.current ? 'Present' : j.endDate];
const HEAD = 'Jane Doe\njane@example.com | (217) 555-0123\n\n';

test('columns set apart with blanks are columns', () => {
  const { of } = read(`${HEAD}EXPERIENCE\nSt. Mary's Hospital, Springfield, IL\nCharge Nurse, ICU                         June 2019 – Present\n• Supervise 14 nurses.\nStaff Nurse, Emergency Department         May 2016 – June 2019\n• Triaged 60 patients daily.`);
  assert.deepEqual(of('experience').map(job), [["St. Mary's Hospital", 'Charge Nurse, ICU', 'Springfield, IL', 'June 2019', 'Present'], ["St. Mary's Hospital", 'Staff Nurse, Emergency Department', 'Springfield, IL', 'May 2016', 'June 2019']]);
  assert.deepEqual(read(`${HEAD}EXPERIENCE\n03/2020 – present  Product Manager, Zeta GmbH, Berlin\n- Own the roadmap.`).of('experience').map(job), [['Zeta GmbH, Berlin', 'Product Manager', '', '03/2020', 'Present']]);
  // Not a list item, a label and its value, nor justified text.
  for (const text of ['•   Cut   cost    by half', 'Languages:     Go, Rust', 'We    moved    all    the    data    over', 'Two  spaces']) assert.equal(blankColumns(text), text);
});

test('a labelled name under "Personal details" is the name', () => {
  const { r } = read('Curriculum Vitae\nPersonal details\nName: Anna Schmidt\nPhone: +49 30 1234567\nEmail: anna@example.de\n\nEducation\nMSc Economics, Humboldt University, 2015');
  assert.deepEqual([r.personal.name, r.personal.title, r.personal.email], ['Anna Schmidt', '', 'anna@example.de']);
});

test('degrees "from" a school, with a grade and a year, and the sections after a skills list', () => {
  const { r, of } = read(`RAHUL VERMA\nrahul.v@example.com\nAcademic Qualification\nB.Tech (Computer Science) from ABC Institute of Technology, Pune with 78% in 2023\nXII from Kendriya Vidyalaya, CBSE with 85% in 2019\nTechnical Skills\nLanguages: C, C++, Java\nDatabase: MySQL\nProjects\nLibrary Management System\nTechnologies: Java, MySQL\nDescription: Built a system to manage books.\nPersonal Details\nDate of Birth: 01/01/2001\nDeclaration\nI hereby declare that the above is true.`);
  assert.deepEqual(of('education').map((e) => [e.degree, e.institution, e.gpa, e.endDate]), [['B.Tech (Computer Science)', 'ABC Institute of Technology, Pune', '78%', '2023'], ['XII', 'Kendriya Vidyalaya, CBSE', '85%', '2019']]);
  assert.deepEqual(of('skills').map((s) => s.category), ['Languages', 'Database']);
  assert.deepEqual(of('projects').map((p) => [p.name, p.technologies, p.description]), [['Library Management System', 'Java, MySQL', '<p>Built a system to manage books.</p>']]);
  assert.match(JSON.stringify(r.sections), /Date of Birth: 01\/01\/2001/);
});

test('an employment type is no employer', () => {
  const { of } = read(`${HEAD}Experience\nBluebird\nMarketing Manager\nFull-time\nJan 2021 - Present · 4 yrs\nAustin, Texas, United States\nLead a team of four.`);
  assert.deepEqual(of('experience').map(job), [['Bluebird', 'Marketing Manager', 'Austin, Texas, United States', 'Jan 2021', 'Present']]);
  assert.match(of('experience')[0].description, /Full-time.*Lead a team/s);
  const lines = [{ text: 'Contract work for Acme\tJan 2020' }, { text: 'Built a contract' }];
  assert.deepEqual(employmentTypes(lines), lines);
});

test('a certificate’s licence number and expiry, a remark about references', () => {
  const { r, of } = read(`${HEAD}CERTIFICATIONS\nRegistered Nurse, License #041-123456\nACLS, exp. 03/2026\n\nVOLUNTEERING\nFood Bank, Volunteer, 2019\nReferences available upon request`);
  assert.deepEqual(of('certifications').map((c) => [c.name, c.credentialId, c.expiry]), [['Registered Nurse', '041-123456', ''], ['ACLS', '', '03/2026']]);
  assert.deepEqual(of('volunteering').map((v) => [v.org, v.role]), [['Food Bank', 'Volunteer']]);
  assert.match(JSON.stringify(r.sections), /References available upon request/);
});

test('"Clients: Acme" under a job is its text, not its employer', () => {
  const [j] = read(`${HEAD}EXPERIENCE\nFreelance Designer (2018-Present)\nClients: Acme, Globex\n- Designed 20 brands`).of('experience');
  assert.deepEqual([j.company, j.role], ['', 'Freelance Designer']);
  assert.match(j.description, /Clients: Acme, Globex/);
});

test('a headline that leads the contact line is the title; a department is no town', () => {
  const { r } = read('Tom Baker\nFull Stack Developer | Berlin | tom@example.dev | github.com/tombaker\n\nWork\nAcme GmbH - Senior Developer (Mar 2020 - now)\n* Moved the shop');
  assert.deepEqual([r.personal.title, r.personal.location, r.personal.github], ['Full Stack Developer', 'Berlin', 'github.com/tombaker']);
  const prof = read('Maria Rossi\nDepartment of Physics, University of Bologna\nmaria@example.it\n\nRESEARCH EXPERIENCE\nPostdoctoral Researcher, CERN, 2019–2022\nWorked on detectors.').r;
  assert.equal(prof.personal.location, '');
  assert.deepEqual(prof.sections.map((s) => s.title).slice(0, 1), ['Research Experience']);
});

test('projects a line each are one each', () => {
  const { of } = read(`${HEAD}Projects\ntapir (https://github.com/tombaker/tapir) - A parser in Rust\nnotes.app - Go, SQLite`);
  assert.deepEqual(of('projects').map((p) => [p.name, p.url, p.technologies, p.description]), [['tapir', 'https://github.com/tombaker/tapir', '', '<p>A parser in Rust</p>'], ['notes.app', '', 'Go, SQLite', '']]);
});

test('a federal résumé: the grade stays with the title, and what follows the dates is text', () => {
  const [j] = read(`${HEAD}WORK EXPERIENCE\nProgram Analyst, GS-13\nDepartment of the Interior, Denver, CO\n05/2018 – Present, 40 hours/week, Salary: $98,000\nDuties: Lead budget planning.`).of('experience');
  assert.deepEqual(job(j), ['Department of the Interior', 'Program Analyst, GS-13', 'Denver, CO', '05/2018', 'Present']);
  assert.match(j.description, /40 hours\/week/);
});

test('"Skills & Interests" is a skills section', () => {
  assert.deepEqual(read(`${HEAD}SKILLS & INTERESTS\nTools: Excel, SQL\nInterests: Running, chess`).of('skills').map((s) => [s.category, s.skills]), [['Tools', 'Excel, SQL'], ['Interests', 'Running, chess']]);
});

test('a side column read first does not name the résumé, and a degree over its school beside the dates is whole', () => {
  const { r, of } = read('CONTACT\nlena@example.com\n+49 170 1234567\nSKILLS\nFigma\nLANGUAGES\nGerman - Native\nLena Vogel\nUX Designer\nEXPERIENCE\nUX Designer, Kolibri GmbH\nMar 2020 – Present\n- Designed the app');
  assert.deepEqual([r.personal.name, r.personal.title, r.personal.email], ['Lena Vogel', 'UX Designer', 'lena@example.com']);
  assert.deepEqual(of('languages').map((l) => l.language), ['German']);
  assert.deepEqual(read(`${HEAD}EDUCATION\n2011 – 2015\nBSc Civil Engineering\nAmerican University of Sharjah`).of('education').map((e) => [e.institution, e.degree, e.startDate, e.endDate]), [['American University of Sharjah', 'BSc Civil Engineering', '2011', '2015']]);
});

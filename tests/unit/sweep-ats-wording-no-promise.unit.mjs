// SWEEP: the ATS Check promised what only a job portal can show, and the live trials (docs/ats/live-portal-results.md)
// say otherwise: an email that "will parse reliably across all job portals", an "ATS-Certified Template", Workday
// "enriching" a record from a LinkedIn address it returned for no file, and an unsourced "up to 40%". No résumé gets
// such a line now, passing or failing, and one short of content is not told of "Critical Parsing Issues".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAtsScore } from '../../src/utils/atsChecker.js';

const full = {
  id: 'w', template: 'classic', settings: {},
  personal: {
    name: 'Mara Quill', title: 'Developer', email: 'mara@example.com', phone: '+1 555 010 2030', location: 'Austin, TX',
    linkedin: 'linkedin.com/in/mara-quill', summary: `<p>${'Builds web shops for small makers. '.repeat(6)}</p>`, hiddenFields: [],
  },
  sections: [
    { id: 'e', type: 'experience', title: 'Experience', visible: true, settings: { titleOrder: 'role' }, items: [{ id: 'e1', company: 'Initech', role: 'Developer', startDate: '2020-01', current: true, description: '<ul><li>Built 3 shops</li><li>Cut costs by 20%</li><li>Led 4 people</li></ul>' }] },
    { id: 'd', type: 'education', title: 'Education', visible: true, items: [{ id: 'd1', institution: 'City College', degree: 'BSc', fieldOfStudy: 'Maths', endDate: '2019' }] },
    { id: 's', type: 'skills', title: 'Skills', visible: true, items: [{ id: 's1', category: 'Tools', skills: 'A, B, C, D, E, F, G, H' }] },
  ],
};
const fields = ['email', 'phone', 'location', 'linkedin', 'summary'];
const RESUMES = [
  full,
  { ...full, personal: { ...full.personal, hiddenFields: fields } },
  { ...full, template: 'sidebar', personal: { ...full.personal, photo: 'data:image/png;base64,AA==' } },
  { id: 'n', template: 'classic', settings: {}, personal: {}, sections: [] },
];

test('no line promises what a portal does with the file', () => {
  for (const r of RESUMES) {
    const report = analyzeAtsScore(r);
    const said = [report.gradeLabel, ...Object.values(report.categories).flatMap((c) => c.items.flatMap((i) => [i.text, i.detail]))].join('\n');
    assert.doesNotMatch(said, /certified|reliably|all job portals|enrich|\d+% (?:Standard|sequential)|up to 40%|drops dramatically|ATS rejection|mandatory for all|Critical Parsing/i);
  }
});

test('the LinkedIn line says what the trials saw: Workday returned no web address', () => {
  const item = analyzeAtsScore(full).categories.contact.items.find((i) => i.id === 'linkedin');
  assert.equal(item.status, 'pass');
  assert.match(item.detail, /Workday returned no web address/);
});

test('no A for a résumé a reader can mix up or an employer cannot answer, whatever its points', () => {
  assert.deepEqual([analyzeAtsScore(full).grade, analyzeAtsScore(full).gradeLabel], ['A+', 'Strong ATS score']);
  const columns = analyzeAtsScore({ ...full, template: 'sidebar' });
  assert.ok(columns.totalScore >= 90, `the points stay: ${columns.totalScore}`);
  assert.deepEqual([columns.grade, columns.gradeLabel], ['B', 'Good content, use one column']);
  assert.equal(analyzeAtsScore({ ...full, template: 'sidebar', settings: { sidebarSingleColumn: true } }).grade, 'A+');
  const unreachable = analyzeAtsScore(RESUMES[1]);
  assert.ok(unreachable.totalScore >= 80);
  assert.deepEqual([unreachable.grade, unreachable.gradeLabel], ['B', 'Fix the critical items first']);
});

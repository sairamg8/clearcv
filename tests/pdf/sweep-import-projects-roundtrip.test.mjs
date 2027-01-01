// SWEEP-04: a résumé's own PDF and Word files, imported back.
// - A project's technologies and address, on the line under its name, went into its description.
// - A project with no dates under one with them (Compact and Academic set no gap between them) went into the
//   description of the one above.
// - The Sidebar's school with a GPA lost its degree; its name wrapped over two lines ("Zoë" / "Çelik-Ångström") was
//   cut in two, the second half the job title.
import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, section, experience, loadModule, render } from './harness.mjs';
import { docxLines, pdfLines } from '../../src/utils/importFile.js';
import { resumeFromText } from '../../src/utils/importText.js';

before(setup);
after(teardown);

const PROJECTS = [
  { name: 'Tidewater', technologies: 'Rust, Kafka', url: 'https://github.com/zoe/tidewater', description: '<p>A capture tool.</p>' },
  { name: 'Lantern', technologies: 'Go, SQLite', description: '<ul><li>Read by many.</li></ul>' },
  { name: 'Osprey', url: 'https://osprey.example.org', description: '<p>A map viewer for hikers.</p>' },
];
const cv = (template, dated) => resume({
  template,
  personal: { name: 'Zoë Çelik-Ångström', title: 'Lead Engineer', email: 'zoe@example.org', phone: '+44 20 7946 0958', location: 'Leeds, UK' },
  sections: [
    experience([{ company: 'Northwind', role: 'Senior Engineer', location: 'London, UK', startDate: 'Mar 2021', current: true, description: '<ul><li>Cut latency by 40%.</li></ul>' }]),
    section('projects', PROJECTS.map((p, i) => ({ ...p, ...(dated && !i ? { startDate: 'Jan 2020', endDate: 'Dec 2020' } : {}) }))),
    section('education', [{ institution: 'University of Leeds', degree: 'BSc', fieldOfStudy: 'Computer Science', location: 'Leeds, UK', gpa: '3.8', startDate: 'Sep 2013', endDate: 'Jun 2016' }]),
  ],
});

for (const template of ['classic', 'academic', 'compact', 'sidebar', 'timeline']) {
  for (const dated of [true, false]) {
    it(`${template}: projects ${dated ? 'with and without' : 'without'} dates, the school and the name come back`, async () => {
      const { pdfjs } = await setup();
      const { renderResumeDocx } = await loadModule('/src/utils/wordExport.js');
      const src = cv(template, dated);
      const files = {
        pdf: await pdfLines((await render(src)).slice(), pdfjs),
        word: await docxLines(new Uint8Array(await (await renderResumeDocx(src)).arrayBuffer())),
      };
      for (const [format, lines] of Object.entries(files)) {
        const back = resumeFromText(lines);
        const items = (type) => back.sections.filter((s) => s.type === type).flatMap((s) => s.items);
        assert.deepEqual([back.personal.name, back.personal.title], ['Zoë Çelik-Ångström', 'Lead Engineer'], format);
        assert.deepEqual(items('projects').map((p) => [p.name, p.technologies || '', p.url || '']), PROJECTS.map((p) => [p.name, p.technologies || '', p.url || '']), format);
        assert.deepEqual(items('education').map((e) => [e.institution, e.degree, e.fieldOfStudy, e.gpa]), [['University of Leeds', 'BSc', 'Computer Science', '3.8']], format);
      }
    });
  }
}

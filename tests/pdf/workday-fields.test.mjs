import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, resume, experience, section, loadModule, render, read } from './harness.mjs';
import { pdfLines, docxLines } from '../../src/utils/importFile.js';
import { resumeFromText } from '../../src/utils/importText.js';
import { generateAtsPlainText } from '../../src/utils/atsPlainText.js';

before(setup);
after(teardown);

it('keeps pasted technology lists distinct from skills without losing formatting', async () => {
  const { applicationCopy } = await loadModule('/src/utils/applicationCopy.js');
  for (const gap of [' ', '&nbsp;', '\u00a0']) {
    const description = `<p>Shipped tools.<br>Tech:${gap}<strong>React</strong>, SQL</p>`;
    const cv = resume({ sections: [experience([{ description }]), section('skills', [{ skills: 'Python' }])] });
    const copy = applicationCopy(cv, { workday: true });
    assert.match(copy.sections[0].items[0].description, /<p>Shipped tools\.<\/p><ul><li>Tech:\s<strong>React<\/strong>, SQL<\/li>/);
    assert.equal(copy.sections[1].title, 'Technical Skills');
    assert.equal(cv.sections[0].items[0].description, description);
  }
});

it('round trips labelled jobs across pages and keeps education, skills and certificates in all three files', async () => {
  const { pdfjs } = await setup();
  const { applicationCopy } = await loadModule('/src/utils/applicationCopy.js');
  const { renderResumeDocx } = await loadModule('/src/utils/wordExport.js');
  const company = 'Northwind Financial Systems and Software Engineering International';
  const jobs = [
    { company, role: 'Analyst | Data', startDate: 'Apr 2024', current: true, location: 'Seattle, WA',
      description: '<ul>' + Array.from({ length: 70 }, (_, i) => `<li>Shipped milestone M${i}X.</li>`).join('') + '</ul>' },
    { company: 'Acme | Global', role: 'Engineer', location: 'Portland, OR', startDate: '2022-06-01', endDate: 'Mar 2024',
      description: '<p>Shipped tools.<br>Tech:&nbsp;React, SQL</p>' },
  ];
  const cv = applicationCopy(resume({ sections: [
    experience(jobs), section('skills', [{ category: 'Tools', skills: 'Python, C++' }]),
    section('education', [{ institution: 'Harbor University', degree: 'Bachelor of Science', fieldOfStudy: 'Robotics' }]),
    section('certifications', [{ name: 'Cloud Developer', issuer: 'Example Academy' }]),
  ] }), { workday: true });
  const pdf = await render(cv);
  assert.ok((await read(pdf)).length > 1);
  const docx = new Uint8Array(await (await renderResumeDocx(cv)).arrayBuffer());
  for (const [format, lines] of [['pdf', await pdfLines(pdf.slice(), pdfjs)], ['word', await docxLines(docx)], ['text', generateAtsPlainText(cv)]]) {
    const text = typeof lines === 'string' ? lines : lines.map(l => l.text).join('\n');
    for (const token of ['Harbor University', 'Robotics', 'Cloud Developer', 'Example Academy', 'Python, C++', 'TECHNICAL SKILLS']) {
      assert.ok(text.includes(token), format + ' ' + token);
    }
    const result = resumeFromText(lines).sections.filter(s => s.type === 'experience').flatMap(s => s.items);
    const fields = j => [j.company, j.role, j.location, j.startDate, j.current ? 'Present' : j.endDate];
    assert.deepEqual(result.map(fields), jobs.map(fields), format);
    for (let i = 0; i < 70; i++) assert.ok(result[0].description.includes(`M${i}X`), format + ' ' + i);
    assert.match(result[1].description, /Tech:\s+React, SQL/);
  }
});

it('recognizes a final technology line inside an existing bullet without nesting lists', async () => {
  const { applicationCopy } = await loadModule('/src/utils/applicationCopy.js');
  const description = '<ul><li>Delivered UI.<br>Tech: React, TypeScript</li></ul>';
  const cv = resume({ sections: [experience([{ description }]), section('skills', [{ skills: 'SQL' }])] });
  const copy = applicationCopy(cv, { workday: true });
  assert.equal(copy.sections[1].title, 'Technical Skills');
  assert.equal(copy.sections[0].items[0].description, description);
});

it('uses the final printed legacy bullet to separate skills from the last job', async () => {
  const { applicationCopy } = await loadModule('/src/utils/applicationCopy.js');
  for (const [description, bullets, expected] of [
    ['Built UI.', ['Tech: React, SQL', '  '], 'Technical Skills'],
    ['<p>Tech: React, SQL</p><p><br></p>', [], 'Technical Skills'],
    ['Tech: React, SQL', ['Built UI.'], 'Skills'],
  ]) {
    const cv = resume({ sections: [experience([{ description, bullets }]), section('skills', [{ skills: 'SQL' }])] });
    assert.equal(applicationCopy(cv, { workday: true }).sections[1].title, expected);
  }
});

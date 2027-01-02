// The Cover Letter generator read the first visible Experience section and the first visible Skills section only, also
// when they held nothing. A blank résumé starts with both empty, so a job and skills entered in sections added with Add
// Section were left out of the letter, and the modal said "This letter has no résumé details to draw on". The résumé
// prints every visible section, and careerItems (careerHistory.js) names the same rule for the letter: the visible
// entries of every visible section. Pinned: the letter cites the first ones that hold something. Fictional data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractResumeHighlights, generateCoverLetter } from '../../src/utils/coverLetterGenerator.js';
import { richTextToPlain } from '../../src/utils/richText.js';

const JOB = { role: 'Lamp Engineer', company: 'Brindlewood', description: '<p>Kept the lamps lit.</p>' };
const resumeWith = (sections) => ({ personal: { name: 'Casey Example', title: '' }, sections });
const jobs = (...items) => ({ type: 'experience', visible: true, items });
const skills = (...items) => ({ type: 'skills', visible: true, items });

const letterOf = (resume) => richTextToPlain(generateCoverLetter({ resume, company: 'Fernhollow' }).body);

test('a job and skills in a second section are cited when the first section of their kind holds nothing', () => {
  for (const [what, first] of [
    ['empty', [jobs(), skills()]],
    ['one blank entry', [jobs({ role: '', company: '' }), skills({ category: '', skills: '' })]],
    ['its entry hidden', [jobs({ role: 'Agent', company: 'Agency', visible: false }), skills({ category: 'Old', skills: 'Fax', visible: false })]],
  ]) {
    const resume = resumeWith([...first, jobs(JOB), skills({ category: 'Core', skills: 'Wiring, Glasswork' })]);
    const found = extractResumeHighlights(resume);
    assert.deepEqual(found.topExperiences.map((e) => [e.role, e.company]), [['Lamp Engineer', 'Brindlewood']], what);
    assert.deepEqual(found.topSkills, ['Wiring', 'Glasswork'], what);
    const letter = letterOf(resume);
    assert.ok(letter.includes('as Lamp Engineer at Brindlewood'), `${what}: ${letter}`);
    assert.ok(letter.includes('Wiring, Glasswork'), `${what}: ${letter}`);
  }
});

test('the first section that holds something leads, and a hidden section is never read (the control)', () => {
  const resume = resumeWith([
    { ...jobs({ role: 'Agent', company: 'Agency' }), visible: false },
    { ...skills({ category: 'Old', skills: 'Fax' }), visible: false },
    jobs(JOB),
    skills({ category: 'Core', skills: 'Wiring, Glasswork' }),
  ]);
  const found = extractResumeHighlights(resume);
  assert.deepEqual(found.topExperiences.map((e) => [e.role, e.company]), [['Lamp Engineer', 'Brindlewood']]);
  assert.deepEqual(found.topSkills, ['Wiring', 'Glasswork']);
  assert.ok(letterOf(resume).includes('as Lamp Engineer at Brindlewood'));
});

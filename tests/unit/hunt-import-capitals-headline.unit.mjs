// A job title in capitals under the name, a blank line over it, that ends in a word section titles end in ("HEAD OF
// CUSTOMER SERVICE", "DIRECTOR OF CUSTOMER EXPERIENCE") was read as the résumé's first section. The header ended there,
// so the contact line under it was that section's text: no job title, no email, no phone and no place. "RESEARCH
// EXPERIENCE" under the contacts is a section, and stays one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeFromText } from '../../src/utils/importText.js';

const CONTACTS = 'casey@example.com | (503) 555-0142 | Portland, OR';
const JOBS = 'EXPERIENCE\nAcme Corp | Jan 2021 – Present\nSupport Lead\n- Built the support team.';
const header = ({ personal: p }) => [p.name, p.title.toLowerCase(), p.email, p.phone, p.location];
const FULL = (title) => ['Casey Example', title, 'casey@example.com', '(503) 555-0142', 'Portland, OR'];

test('a job title in capitals that ends in "service" or "experience" is the title, and the contacts under it are read', () => {
  for (const title of ['HEAD OF CUSTOMER SERVICE', 'DIRECTOR OF CUSTOMER EXPERIENCE']) {
    const r = resumeFromText(`CASEY EXAMPLE\n\n${title}\n\n${CONTACTS}\n\n${JOBS}`);
    assert.deepEqual(header(r), FULL(title.toLowerCase()));
    assert.deepEqual(r.sections.map((s) => s.title), ['Experience']);
  }
});

test('another title in capitals reads so already, and a first section named so under the contacts is a section', () => {
  assert.deepEqual(header(resumeFromText(`CASEY EXAMPLE\n\nSUPPORT MANAGER\n\n${CONTACTS}\n\n${JOBS}`)), FULL('support manager'));
  const r = resumeFromText(`CASEY EXAMPLE\n${CONTACTS}\n\nRESEARCH EXPERIENCE\nLab Assistant, Lakeside University, 2019 – 2022\nRan the spectrometer.`);
  assert.deepEqual(header(r), FULL(''));
  assert.deepEqual(r.sections.map((s) => s.title), ['Research Experience']);
});

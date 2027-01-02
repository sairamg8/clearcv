// A References section's lines read as people, one entry each, where the text shows who is who; else null, and the
// section stays the text it is (importText.js). Nothing is guessed away: a line with no field of its own (an address,
// a letter of praise) leaves the whole section as text.
import { CORPORATE, REGION_END, ROLE, SCHOOL, contactOf, dated, headerPieces, headingType, inlinePair, readDateRange } from './importText.js';
import { LIST_MARK } from './importForeign.js';

export const REFERENCES_HEADING = /^(?:\p{L}+\s+)?(?:references|referees)$/iu;

const WORD = "\\p{Lu}[\\p{L}.'’-]*";
/** A person's name, then nothing, or the rest of the line after a comma, a dash or in brackets. */
const PERSON = new RegExp(`^(${WORD}(?:\\s+(?:de|del|der|den|di|da|dos|van|von|la|le|bin|al|${WORD})){1,5}(?:,\\s+(?:Ph\\.?D|M\\.?D|MBA|MSc|CPA|RN|PE|Jr|Sr|Esq)\\b\\.?)*)(?:,\\s+|\\s+[-–—]\\s+|\\s*\\((?=[^()]*\\)$)|$)(.*)$`, 'u');
const HONORIFIC = /^(?:dr|prof|professor|mr|mrs|ms|mx)\.?\s+/i;
/** A word of a company's name, no person's. */
const COMPANY_WORD = /\b(?:corp|corporation|inc|ltd|llc|gmbh|plc|company|group|bank|hospital|clinic|services?|solutions|labs?|technologies|systems|studios?|partners|agency|department|team)\b/i;
/** What a reference was to the applicant: the fields the line before it can hold are the title and the company. */
const RELATION = /^(?:(?:former|previous|current|past|my)\s.*|(?:(?:line|direct|reporting|immediate)\s+)?(?:manager|supervisor|boss)|(?:academic|thesis)\s+(?:advis[oe]r|supervisor)|direct\s+report|colleague|co-?worker|teammate|peer|mentor|client)$/i;
const LABELS = [
  ['relationship', /^relation(?:ship)?\s*:\s*/i], ['jobTitle', /^(?:job\s+title|title|position|designation)\s*:\s*/i],
  ['company', /^(?:company|organi[sz]ation|employer)\s*:\s*/i],
];

/** `text` as a person's name and what follows it on the line, or null. */
function personOf(text) {
  const m = PERSON.exec(text.replace(/^(?:full\s+)?name\s*:\s*/i, ''));
  const name = m && m[1].replace(HONORIFIC, '');
  if (!m || ROLE.test(name) || SCHOOL.test(name) || COMPANY_WORD.test(name) || headingType(name)) return null;
  return { name: m[1], rest: m[2].replace(/^([^()]*)\)$/, '$1') };
}

/** The e-mail or the phone `piece` is ("pat@example.com", "Phone: 555 0100", "T: 555 0100"), or null. */
function reach(piece) {
  if (readDateRange(piece)) return null;
  const found = [piece, piece.replace(/^(?:[empt]|e-?mail|phone|tel|mobile|cell|mob|ph)\b[.:]*\s*/i, '')].map(contactOf).find((c) => c?.key === 'email' || c?.key === 'phone');
  return found || null;
}

/** A text's fields: cut at a dash or at commas only where a contact stands among them, else "CTO, Acme" at its comma. */
function cut(text) {
  if (reach(text)) return [text];
  for (const mark of [/\s+[—–-]\s+/, /,\s+/]) {
    const parts = text.split(mark).filter(Boolean);
    if (parts.length < 2 || !parts.some(reach)) continue;
    const whole = []; // "Acme, Inc." is one field
    for (const p of parts) {
      if (whole.length && CORPORATE.test(`, ${p}`)) whole.push(`${whole.pop()}, ${p}`);
      else whole.push(p);
    }
    return whole.flatMap(cut);
  }
  return inlinePair([text]);
}
const fieldsIn = (text) => headerPieces(text).flatMap(cut);

/** One person's fields from the name and the texts after it, or null where one has no place. */
function readPerson({ name, texts }) {
  const out = { name, jobTitle: '', company: '', relationship: '', email: '', phone: '' };
  let rest = [];
  for (const part of texts.flatMap(fieldsIn)) {
    const contact = reach(part);
    const label = LABELS.find(([, re]) => re.test(part));
    if (contact) {
      if (contact.key === 'email' && out.email) return null;
      out[contact.key] = out[contact.key] ? `${out[contact.key]} / ${contact.value}` : contact.value;
    } else if (label) {
      if (out[label[0]]) return null;
      out[label[0]] = part.replace(label[1], '');
    } else if (part.length > 80 || /@|:\/\/|www\.|:\s|^\d|\d{5}/.test(part) || REGION_END.test(part) || dated({ text: part })
      || (/[.!?]$/.test(part) && part.split(/\s+/).length > 4)) return null;
    else rest.push(part);
  }
  const at = rest.findIndex((p, i) => (i > 0 || rest.length === 1) && RELATION.test(p) && !(rest.length === 1 && ROLE.test(p)));
  const relation = at >= 0 ? at : rest.length === 3 && !ROLE.test(rest[2]) ? 2 : -1;
  if (relation >= 0) {
    if (out.relationship) return null;
    out.relationship = rest[relation];
    rest = rest.filter((_, i) => i !== relation);
  }
  if (rest.length === 1) rest = out.jobTitle || (!ROLE.test(rest[0]) && !out.company) ? ['', rest[0]] : [rest[0], ''];
  const [jobTitle = '', company = ''] = rest.length === 2 && ROLE.test(rest[1]) && !ROLE.test(rest[0]) ? [rest[1], rest[0]] : rest;
  if (rest.length > 2 || (jobTitle && out.jobTitle) || (company && out.company)) return null;
  const read = { ...out, jobTitle: jobTitle || out.jobTitle, company: company || out.company };
  return read.email || read.phone || ROLE.test(read.jobTitle) ? read : null;
}

/** A References section's lines as its people's fields, or null where they cannot be told apart. */
export function referencesOf(lines) {
  // The people side by side on a row: one, or as many as it has columns (the PDF's cards, two to a row). `told`: a
  // contact has been read, which ends a person's fields, so a name after it is the next person's.
  const rows = [];
  for (const l of lines) {
    if (l.text.length > 300) return null;
    const cells = l.text.replace(LIST_MARK, '').split('\t').map((c) => c.trim()).filter(Boolean);
    const heads = cells.map(personOf);
    const fresh = l.gap || l.hint === 'entry' || LIST_MARK.test(l.text);
    let row = rows.at(-1);
    if (heads[0] && (!row || fresh || row.told)) {
      const across = heads.length > 1 && heads.every((h) => h && !h.rest);
      row = { people: across ? heads.map((h) => ({ name: h.name, texts: [] })) : [{ name: heads[0].name, texts: [heads[0].rest, ...cells.slice(1)].filter(Boolean) }], told: false };
      rows.push(row);
    } else if (row?.people.length === 1) {
      row.people[0].texts.push(...cells);
      row.mixed ||= Boolean(heads[0]); // a second name and no contact between: two people run together, or a company's name
    } else if (row?.people.length === cells.length) cells.forEach((c, k) => row.people[k].texts.push(c));
    else return null;
    row.told ||= cells.flatMap(fieldsIn).some(reach);
  }
  const people = rows.flatMap(({ people: them, mixed }) => them.map(readPerson).map((p) => (mixed && !p?.email && !p?.phone ? null : p)));
  return people.length && people.every(Boolean) ? people : null;
}

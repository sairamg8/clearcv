// Habits of résumés made elsewhere, turned into the lines the text import (importText.js) reads: columns set apart
// with blanks, a "Name:" label, an employment type on a line of its own, "B.Tech from … with 78% in 2023". Plain text
// in, plain text out, so each rule stands alone; a line no rule fits is handed back as it is.
import { BULLET, DEGREE, dated, freelanceFor, headingType, jobFields, readDateRange } from './importText.js';

export const LIST_MARK = /^\s*(?:[•◦▪●○■*+\-–—]|\(?\d{1,2}[.)])\s+/;

/** What parts two fields or two dates, blanks around it: "|", "·", "–", "to". No field of its own. */
const MARK = /(\S) +([|•·◆⋅∙▪/~\u2010-\u2015\u2212-]|to|until|through) +(?=\S)/gi;
const GAP = /([^\s:]) {3,}(?=\S)/g;
/** "W O R K   E X P E R I E N C E": one letter at a time, the wide gaps between its words. */
const LETTER_SPACED = /^\s*\p{L}(?: +\p{L}){3,}\s*$/u;

/**
 * A line whose columns are set apart with blanks — "Charge Nurse, ICU          June 2019 – Present", "03/2020 – present
 * Product Manager, Zeta" — with a tab at each, as a PDF's or Word's columns come. The blanks were taken for one, and the
 * date was no longer the line's own. Not in a list item, nor after a label's colon, nor in justified text (many such gaps),
 * nor in a heading typed wide ("WORK   EXPERIENCE").
 * Labels lined up before their colon ("Email         : a@b.co", or a tab there) keep their values.
 */
export function blankColumns(typed) {
  const text = typed.replace(/(\S)(?:\t| [ \t])[ \t]*:[ \t]*/g, '$1 : ');
  if (!/\S {2}/.test(text) || LIST_MARK.test(text)) return text;
  if (LETTER_SPACED.test(text) || (!/\d/.test(text) && headingType(text))) return text;
  const joined = text.replace(MARK, '$1 $2 ');
  const led = /^(\s*\S.{2,40}?) {2,}(?=\S)/.exec(joined);
  const dated = Boolean(led && readDateRange(led[1]));
  const line = dated ? `${led[1]}\t${joined.slice(led[0].length)}` : joined;
  const gaps = (text.match(GAP) || []).length - (dated ? 1 : 0); // those around a mark too: justified text has dashes
  return gaps <= 3 ? line.replace(GAP, '$1\t') : line;
}

const NAME_LABEL = /^(?:full\s+)?name\s*[:\t]\s*(?=\S)/i;
const ABOVE_NAME = /^(?:personal\s+(?:details|information|data|profile)|contact(?:\s+(?:details|information))?|bio-?\s*data)\s*:?$/i;

/** The header with a labelled name first and unlabelled: "Personal details" over "Name: Anna Schmidt" named the résumé "Personal details". */
export function labelledName(lines) {
  const at = lines.slice(0, 5).findIndex((l) => NAME_LABEL.test(l.text));
  if (at < 0 || !lines.slice(0, at).every((l) => ABOVE_NAME.test(l.text.trim()))) return lines;
  return [{ ...lines[at], text: lines[at].text.replace(NAME_LABEL, '') }, ...lines.slice(at + 1)];
}

/**
 * The header first where a side column (a Word table's: "CONTACT", "SKILLS" …) is read before it: "Lena Vogel" over "UX
 * Designer" over the next heading. The résumé was named "Contact". `heading`, `headline`: does a line read as one?
 */
export function nameUnderColumn(lines, heading, headline) {
  if (!lines[0] || lines[0].hint || !heading(lines[0].text)) return lines;
  const at = lines.findIndex((l, i) => i > 0 && /^\p{Lu}[\p{L}.'’-]*(?:\s+[\p{L}.'’-]+){1,3}$/u.test(l.text) && !heading(l.text) && !headline(l.text)
    && lines[i + 1] && headline(lines[i + 1].text) && !/\d|\t/.test(lines[i + 1].text) && (!lines[i + 2] || heading(lines[i + 2].text)));
  return at < 0 ? lines : [lines[at], lines[at + 1], ...lines.slice(0, at), ...lines.slice(at + 2)];
}

/** "References available upon request": a remark, no entry's line. */
export const REFERENCES_REMARK = /^references?\s+(?:(?:are|will\s+be)\s+)?(?:available|provided|furnished)\b.{0,30}\brequest\.?$/i;

const EMPLOYMENT = '(?:full|part)[- ]time|contract|internship|freelance|self-employed|permanent|temporary|seasonal|apprenticeship';
const EMPLOYMENT_LINE = new RegExp(`^(?:${EMPLOYMENT})$`, 'i');
const EMPLOYMENT_PIECE = new RegExp(`\\s+[·•|]\\s+(${EMPLOYMENT})(?=\\s+[·•|]\\s|\\t|$)`, 'i');
/** What can be all a job says of its employer ("Self-employed") or of its title ("Internship"). */
const EMPLOYMENT_FIELD = /^(?:internship|apprenticeship|self-employed)$/i;
/** "Reporting Manager: Pat Example": whom the job reported to, no title of its own. */
export const REPORTED_TO = /^(?:(?:reporting|line|direct|immediate)\s+(?:manager|supervisor|officer|head|lead|director)|supervisor)(?:['’]s)?(?:\s+name)?\s*:\s*\S/i;

/**
 * A job's lines with its employment type ("Full-time", LinkedIn's) taken out and kept on its dated line (`types`), whose
 * entry's text it leads: on a line of its own, or after the employer ("Bluebird · Full-time"), it was read as the employer.
 * With no dated line near it, it stays where it is, and so does a "Self-employed" or an "Internship" that is the job's
 * only employer or title, or a "Freelance" that is its only employer. A "Reporting Manager: …" right over the job's dates
 * goes the same way: it was read as the title.
 */
export function employmentTypes(lines) {
  // The nearest dated line over or under line `i`, not past a list, nor past a blank line but where `gaps` says so. Four
  // lines are as far as a job's header goes. -1 for none.
  const nearest = (i, step, gaps = false) => {
    for (let k = i + step; lines[k] && Math.abs(k - i) <= 4; k += step) {
      if (BULLET.test(lines[k].text) || (!gaps && lines[Math.max(k, k - step)].gap)) return -1;
      if (dated(lines[k])) return k;
    }
    return -1;
  };
  // Whether `type` is the only employer or title of the job whose header runs from line `from` to `to`, or starts some lines over it.
  const onlyField = (type, from, to) => {
    let at = from;
    while (at > 0 && from - at < 4 && !lines[at].gap && !BULLET.test(lines[at - 1].text) && !dated(lines[at - 1])) at -= 1;
    const others = lines.slice(at, to + 1).flatMap((l) => jobFields(l.text)).filter((p) => !EMPLOYMENT_LINE.test(p) && !REPORTED_TO.test(p));
    return others.length < 2 && (EMPLOYMENT_FIELD.test(type) || freelanceFor(type, others[0]));
  };
  const overDates = (i) => Boolean(lines[i + 1] && !lines[i + 1].gap && readDateRange(lines[i + 1].text.split(/\t|\s[|·•]\s/)[0]));
  const rest = lines.map((l) => l.text); // each line without its type, null for one that was its type alone
  const types = lines.map(() => []);
  lines.forEach((l, i) => {
    const alone = !l.hint && (EMPLOYMENT_LINE.test(l.text) || (REPORTED_TO.test(l.text) && !dated(l) && overDates(i)));
    const piece = alone || BULLET.test(l.text) ? null : EMPLOYMENT_PIECE.exec(l.text);
    if (!alone && !piece) return;
    const under = alone && i > 0 && !BULLET.test(lines[i - 1].text) && dated(lines[i - 1]);
    const at = piece && dated(l) ? i : under ? i - 1 : [nearest(i, 1), nearest(i, -1), nearest(i, 1, true)].find((k) => k >= 0);
    if (at === undefined) return;
    const type = alone ? l.text : piece[1];
    // After the dates on their line stands the place: no type is one.
    const afterDate = piece && dated({ text: l.text.slice(0, piece.index) });
    if (!afterDate && onlyField(type, Math.min(i, at), Math.max(i, at))) return;
    types[at].push(type);
    rest[i] = alone ? null : l.text.slice(0, piece.index) + l.text.slice(piece.index + piece[0].length);
  });
  return lines.flatMap((l, i) => {
    if (rest[i] === null) return [];
    return rest[i] === l.text && !types[i].length ? [l] : [{ ...l, text: rest[i], types: types[i] }];
  });
}

/** "05/2018 – Present, 40 hours/week, Salary: $98,000", a federal résumé's: the dates, then what follows them as text under them. */
export function datesThenText(lines) {
  return lines.flatMap((l) => {
    const at = LIST_MARK.test(l.text) || l.text.includes('\t') ? -1 : l.text.indexOf(', ');
    const range = at > 0 && at < 40 ? readDateRange(l.text.slice(0, at)) : null;
    if (!range || !(range.end || range.current)) return [l];
    return [{ ...l, text: l.text.slice(0, at) }, { text: l.text.slice(at + 2), depth: 0, gap: false }];
  });
}

/** A project's name and what it is, on one line: "notes.app - Offline notes, 2k users". */
export const NAME_DASH = /^\S.{0,39}?(?:\s+\((?:https?:\/\/|www\.)[^)\s]+\))?\s+[-–—]\s+\S/;
/** Words that say what a project is, no list of its technologies: "A parser in Rust". */
export const isRemark = (text) => !text.includes(',') && text.split(/\s+/).length >= 4 && text.split(/\s+/).filter((w) => /^\p{Ll}+$/u.test(w)).length >= 2;

const FROM_SCHOOL = /^(.{1,80}?)\s+from\s+(.{3,100}?)(?:\s+with\s+(?:an?\s+)?([\d.]+\s*(?:%|c?gpa|\/\s*\d+)?(?:\s*c?gpa)?))?(?:,?\s+in\s+((?:19|20)\d{2}))?\.?$/i;
/** A degree by its letters ("B.Com", "MCA"), or a school year that stands for one: "XII", "Class X", "10th", "Intermediate". */
const SHORT_DEGREE = /^(?:Class\s+)?(?:\p{Lu}[\p{L}.]{0,5}\p{Lu}(?!\p{L})|\p{Lu}\.\s?\p{L}|X\b|1[0-2](?:th\b|\+)|Intermediate\b|Matric|(?:(?:Higher|Senior)\s+)?Secondary\b|Graduation\b)/u;
/** Whether what stands before "from" is a degree, no sentence's words: "Won a research grant", "Received a certificate". */
const isDegree = (text) => {
  const at = text.search(DEGREE);
  return SHORT_DEGREE.test(text) || (at >= 0 && !/(?:^|\s)\p{Ll}/u.test(text.slice(0, at)));
};

/** "B.Tech (Computer Science) from ABC Institute, Pune with 78% in 2023" as the school, the degree, the year and the grade. */
export function degreeFromSchool(lines) {
  return lines.flatMap((l) => {
    const m = l.hint || LIST_MARK.test(l.text) || l.text.includes('\t') ? null : FROM_SCHOOL.exec(l.text);
    if (!m || !(m[3] || (m[4] && isDegree(m[1])))) return [l];
    const grade = m[3] ? [{ text: `Grade: ${m[3].trim()}`, depth: 0, gap: false }] : [];
    return [{ ...l, text: [m[2], m[1], m[4] && `Graduated ${m[4]}`].filter(Boolean).join('\t') }, ...grade];
  });
}

/** A certificate's line with its number and expiry as the named fields the import knows: "…, License #041-1", "…, exp. 03/2026". */
export function certificateTails(lines) {
  return lines.map((l) => {
    const text = l.text
      .replace(/[,;]\s*(?:exp(?:ires|iry|\.)?|valid\s+(?:until|through|till))\s*:?\s*([^,;]+)$/i, (all, date) => (readDateRange(date) ? `\tExpires: ${date.trim()}` : all))
      .replace(/[,;]\s*licen[cs]e\s*(?:#|no\.?|number)?\s*:?\s*([A-Z\d][\w.-]*\d[\w.-]*)(?=\t|$)/i, '\tID: $1');
    return text === l.text ? l : { ...l, text };
  });
}

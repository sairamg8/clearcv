// The Sidebar template, Tags and Bars print a skill category in capitals (skills.js, skillCategory). The import reads
// such a section's categories back in a readable case: "LANGUAGES" as "Languages", "CI/CD" as it is.

/** Words written in a case of their own, by their capitals. In one string: a site's name quoted alone marks a table of contact fields (contacts.js). */
const OWN_CASE = new Map(('DevOps DevSecOps MLOps NoSQL MySQL PostgreSQL JavaScript TypeScript GraphQL GitHub GitLab SaaS PaaS IaaS APIs iOS macOS '
  + 'JSON REST AJAX SOAP RHEL CUDA FPGA SCADA HIPAA').split(' ').map((w) => [w.toUpperCase(), w]));
/** Short words that are no abbreviation: any other of up to three letters is taken for one ("AWS", "ERP", "QA"). */
const SHORT_WORD = new Set(['WEB', 'APP', 'DEV', 'OPS', 'BIG', 'KEY', 'NEW', 'GO', 'NO', 'NON', 'TOP', 'END',
  'LOW', 'PRE', 'LAB', 'LAW', 'TAX', 'ART', 'AD', 'ADS', 'PAY', 'JOB', 'CAR', 'AIR', 'OIL', 'GAS']);
const SMALL = new Set(['AND', 'OF', 'THE', 'IN', 'FOR', 'AT', 'ON', 'TO', 'A', 'AN', 'OR', 'WITH']);

const isCaps = (text) => /\p{Lu}/u.test(text) && !/\p{Ll}/u.test(text);

/** One word of a category in capitals; `first`: the category opens with it. No vowel or a digit in it ("HTML", "ES6") is an abbreviation's. */
function readable(word, first) {
  if (OWN_CASE.has(word)) return OWN_CASE.get(word);
  if (!first && SMALL.has(word)) return word.toLowerCase();
  const short = word.length <= 3 && !SHORT_WORD.has(word) && !SMALL.has(word);
  if (short || /\d/.test(word) || !/[AEIOUY]/.test(word.normalize('NFD'))) return word;
  return word[0] + word.slice(1).toLowerCase();
}

/** A skills section's `items` with their categories in a readable case, where every one of them is in capitals; else as they are. */
export function readableCategories(items) {
  const named = items.filter((i) => i.category);
  if (!named.length || !named.every((i) => isCaps(i.category))) return items;
  return items.map((i) => ({ ...i, category: i.category.replace(/[\p{L}\p{M}\d'’]+/gu, (word, at) => readable(word, at === 0)) }));
}

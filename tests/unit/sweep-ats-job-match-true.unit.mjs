// SWEEP: the ATS tab's job scanner told people things that were not so.
// - A skill spelled another way was missing: "ReactJS" on a résumé with "React.js", "API" beside "REST APIs", "front end"
//   beside "front-end", "Kubernetes" beside "k8s", "CI/CD" beside "CI / CD".
// - A German, French or Spanish posting's "und", "vous" and "para" were its missing skills, "+" writing them into Skills,
//   and a résumé with the posting's tools read "5% Match".
// - A Japanese posting's "ReactとTypeScriptの経験が必要です" was one keyword.
// - An English posting's "delightful", "excellent" and "benefits" took the places of its tools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractJobKeywords, matchResumeWithJob } from '../../src/utils/atsChecker.js';

const keywords = (posting) => extractJobKeywords(posting).map((k) => k.keyword);
const resume = (skills, summary = '') => ({
  id: 'sw', template: 'classic', settings: {},
  personal: { name: 'Mara Quill', title: 'Developer', summary, hiddenFields: [] },
  sections: [{ id: 'sk', type: 'skills', title: 'Skills', visible: true, settings: {}, items: [{ id: 's1', category: 'Tools', skills }] }],
});
const missing = (skills, posting) => matchResumeWithJob(resume(skills), posting).missingKeywords;

test('a skill spelled another way is matched', () => {
  const pairs = [
    ['React.js', 'ReactJS'], ['ReactJS', 'React'], ['Node', 'Node.js'], ['NodeJS', 'Node.js'], ['Vue', 'VueJS'], ['k8s', 'Kubernetes'],
    ['Postgres', 'PostgreSQL'], ['Golang', 'Go'], ['REST APIs', 'API'], ['API', 'APIs'], ['microservice', 'microservices'],
    ['front-end', 'frontend'], ['frontend', 'front end'], ['CI / CD', 'CI/CD'], ['unit tests', 'unit testing'], ['dashboards', 'dashboard'],
  ];
  for (const [has, asks] of pairs) assert.deepEqual(missing(has, `${asks}. ${asks}.`), [], `${asks} on a résumé with ${has}`);
});

test('a word that only looks alike is still missing (the guard)', () => {
  for (const [has, asks] of [['Java', 'JavaScript'], ['JavaScript', 'Java'], ['AW', 'AWS'], ['a window seat', 'Windows'], ['go-to person', 'Golang'], ['next steps', 'Next.js'], ['excels at sport', 'Excel'], ['C', 'C++']]) {
    assert.deepEqual(missing(has, `${asks}. ${asks}.`), [asks], `${asks} on a résumé with ${has}`);
  }
});

test('a posting in German, French, Spanish, Portuguese, Italian or Dutch gives its skills, not its small words', () => {
  const postings = [
    ['Wir suchen für unser Team einen Entwickler. Du bist für die Plattform verantwortlich und bringst Erfahrung mit React und Docker mit.', ['wir', 'für', 'und', 'die', 'mit', 'du', 'einen']],
    ['Nous recherchons un développeur pour rejoindre notre équipe. Vous maîtrisez React et Docker, et vous parlez l’anglais.', ['nous', 'un', 'pour', 'vous', 'et', "l'anglais"]],
    ['Buscamos un desarrollador para nuestro equipo con experiencia en React y Docker. Serás responsable de las aplicaciones.', ['un', 'para', 'nuestro', 'con', 'en', 'de', 'las']],
    ['Procuramos uma pessoa para a nossa equipa com experiência em React e Docker. Você será responsável pelo produto.', ['uma', 'para', 'nossa', 'com', 'você', 'pelo']],
    ['Cerchiamo uno sviluppatore per il nostro team con esperienza di React e Docker. Sei responsabile della piattaforma.', ['uno', 'per', 'il', 'nostro', 'con', 'della']],
    ['Wij zoeken een ontwikkelaar voor ons team met ervaring in React en Docker. Je bent verantwoordelijk voor het platform.', ['wij', 'een', 'voor', 'met', 'en', 'je', 'het']],
  ];
  for (const [posting, small] of postings) {
    const got = keywords(posting).map((k) => k.toLowerCase());
    for (const word of small) assert.ok(!got.includes(word), `"${word}" in ${got.join(', ')}`);
    for (const word of ['react', 'docker']) assert.ok(got.includes(word), `${word} in ${got.join(', ')}`);
  }
});

test('those small words stay names in an English posting (the guard)', () => {
  const got = keywords('Cast parts with the die shop in Las Vegas. Own the El Paso line, DES encryption and Com Hem billing.');
  for (const word of ['die', 'Las', 'El', 'DES', 'Com']) assert.ok(got.includes(word), `${word} in ${got.join(', ')}`);
});

test('a Japanese posting gives the names in it, and they match a résumé written the same way', () => {
  const posting = 'ReactとTypeScriptの経験が必要です。';
  assert.deepEqual(keywords(posting).sort(), ['React', 'TypeScript']);
  const m = matchResumeWithJob(resume('React', '<p>TypeScriptで開発。</p>'), posting);
  assert.equal(m.matchPercentage, 100, JSON.stringify(m));
});

test('what every posting says is no keyword', () => {
  const got = keywords('A fast-growing company building delightful products. Excellent benefits, health insurance, 30 days of vacation. We are an equal opportunity employer regardless of gender, age or disability. You know Kafka and Terraform.');
  for (const word of ['fast-growing', 'delightful', 'Excellent', 'benefits', 'insurance', 'vacation', 'gender', 'disability']) assert.ok(!got.includes(word), `"${word}" in ${got.join(', ')}`);
  for (const word of ['Kafka', 'Terraform']) assert.ok(got.includes(word), got.join(', '));
});

// The words of a job posting that name no skill, for the ATS tab's job scanner (atsChecker.extractJobKeywords), and the
// other spellings a résumé may give a keyword. Pure, with no imports: Node's test runner loads it as it is.

const words = (text) => text.split(/\s+/).filter(Boolean);

/**
 * What an English posting says about the company, its offer and what everyone is asked for. They took most of the 40
 * keywords kept, so a résumé that named every tool of the posting was told "15% Match" and to add "delightful".
 */
export const POSTING_FILLER = new Set(words(`
  us across world millions growing fast-growing fastest-growing leading innovative delightful exciting passionate dynamic
  excellent great good best better highly well well-versed ideally familiar proven track record comfortable eager motivated
  self-motivated detail-oriented hands-on bachelor bachelors masters degree equivalent related relevant field
  minimum least bonus nice nice-to-have must-have whatever
  apply applying application applicant applicants hiring hire candidates roles positions opportunities careers career
  benefits perks salary compensation competitive package vacation holiday holidays paid insurance health dental vision pension
  401k 401 parental leave equity days hours hour week weeks month months year annual per day daily full-time part-time
  permanent contract hybrid onsite on-site remote-first office offices location located based
  diversity diverse inclusion inclusive employer regardless gender age sex sexual orientation disability veteran national
  origin protected applicable law discriminate celebrate belonging accommodation accommodations
  responsible responsibility duties day-to-day help helping ensure ensuring provide providing support supporting make making
  take taking use using used want wants need needs needed like love bring brings come grow offer offers offering include
  includes etc able also well within without along alongside among around every everyone many much new next one two three four
  five several various multiple key high high-quality quality world-class part things way ways right get give keep
  people person individual someone together others partner partners closely effectively successfully successful
  collaborate collaborating write writing deliver delivering build building work-life
  about description overview summary requirement qualification responsibilities responsibility
  excited enthusiastic self-starter fun friendly welcoming learn more meet thrive
  `));

/**
 * The small words of the languages postings are most often written in here. Read as keywords, "und", "der" and "para"
 * were a German or a Spanish posting's missing skills, and "+" wrote them into Skills. One language's list is used only
 * on a posting written in it (languageStops): "die", "des" and "com" are words or names elsewhere.
 */
const LANGUAGES = [
  // German
  `der die das den dem des ein eine einen einem einer eines und oder aber wir uns unser unsere unseren unserem unserer du dich
  dir dein deine deinen deinem deiner sie ihr ihre ihren ihnen ich es er mit für von vom zu zum zur im am auf aus bei beim
  nach über unter durch gegen ohne um als wie wenn dass ob nicht kein keine auch noch nur schon sehr sowie sowohl bzw ist
  sind bist war wird werden wirst kann kannst können hast hat haben sein seine suchen sucht bieten bietet bringst bringen
  arbeiten arbeitest arbeit gute guten gutes guter mehr viel viele alle alles jede jeder jeden diese dieser dieses diesem was
  wer wo dort hier dabei damit dafür deine aufgaben profil anforderungen erfahrung erfahrungen kenntnisse jahre jahren tage
  urlaub stelle bewerbung bewerben team unternehmen verantwortlich verantwortung möglichkeit möglichkeiten arbeitsverhältnis
  unbefristet unbefristetes unbefristeter m w d gmbh idealerweise mindestens mitbringst gerne freuen vollzeit teilzeit eur in/n`,
  // French
  `le la les un une des du de et ou mais nous notre nos vous votre vos il elle ils elles on je tu ce cet cette ces que qui quoi
  dont où avec sans pour par sur sous dans en au aux vers chez entre est sont êtes serez sera être avoir avez avons ont a plus
  très bien aussi ainsi afin comme si ne pas tout tous toute toutes autre autres même leur leurs son sa ses recherchons
  recherche rejoindre rejoignez équipe équipes poste postes entreprise expérience expériences ans année années profil missions
  mission responsable compétences maîtrisez maîtrise offrons proposons candidature cdi cdd télétravail similaire idéalement
  l'équipe d'un d'une d'expérience l'entreprise`,
  // Spanish
  `el la los las un una unos unas de del al y e o u pero que quien como para por con sin sobre entre en es son ser será serás
  eres está están estar tener tienes tiene has ha se su sus tu tus te nos nuestro nuestra nuestros nuestras más muy también
  ya no si cuando donde cada todo todos toda todas otro otros otra otras este esta estos estas buscamos busca ofrecemos
  requiere requisitos funciones experiencia años año equipo empresa puesto trabajo responsable responsabilidades conocimientos
  conocimiento nivel buen buena ganas contrato indefinido salario vacaciones perfil imprescindible valorable incorporarse`,
  // Portuguese
  `o a os as um uma uns umas de do da dos das no na nos nas ao aos à às e ou mas que quem como para por pelo pela com sem sobre
  entre em é são ser será você seu sua seus suas nosso nossa nossos nossas mais muito também não se quando onde cada todo todos
  toda todas outro outros este esta buscamos procuramos oferecemos requisitos experiência anos ano equipe equipa empresa vaga
  trabalho responsável responsabilidades conhecimento conhecimentos nível desejável benefícios`,
  // Italian
  `il lo la i gli le un uno una di del dello della dei degli delle a al allo alla ai agli alle da dal dalla in nel nella nei
  nelle con su sul sulla per tra fra e ed o ma che chi come se non più molto anche è sono sei sarà essere avere hai ha tuo tua
  tuoi tue nostro nostra nostri nostre suo sua questo questa questi queste ogni tutto tutti altri cerchiamo offriamo requisiti
  esperienza anni anno azienda lavoro posizione responsabile conoscenza conoscenze livello buona candidato contratto ricerca`,
  // Dutch
  `de het een en of maar wij we ons onze jij je jouw u uw zij hij ik met voor van naar op aan in uit bij om te als dat die dit
  deze er ook nog niet geen wel zeer meer veel alle elke ben bent is zijn was wordt worden hebt heb hebben heeft kan kunt
  kunnen gaat zoeken bieden vragen ervaring jaar jaren functie functie-eisen werk werken werkt team bedrijf minimaal goede
  goed kennis verantwoordelijk samen binnen vacature vakantiedagen salaris wat wie waar`,
].map((text) => new Set(words(text)));

/** Japanese and Chinese words every posting has. */
const EAST_ASIAN = new Set(words(`募集 経験 必要 仕事 会社 以上 歓迎 勤務 弊社 業務 担当 応募 条件 資格 年収 給与 当社 私達 場合 可能 関する
  我们 公司 工作 负责 要求 优先 能力 相关 熟悉 具有 岗位 职责 经验 进行 团队 以及 良好 任职 描述 薪资 欢迎`));

/**
 * The small words of the languages `tokens` (lower-cased) are written in, as one test: a list counts when three of its
 * words are there and they make up a seventh of the text. An English posting never reaches that in another's list.
 * `isSmall(word)`, and `bare(word)`: in French and Italian, a word without the article joined to it ("l'anglais").
 */
export function languageStops(tokens) {
  const used = LANGUAGES.filter((list) => {
    let hits = 0;
    for (const t of tokens) if (list.has(t)) hits += 1;
    return hits >= 3 && hits * 7 >= tokens.length;
  });
  const elides = used.some((list) => list.has('le')); // French and Italian
  return {
    isSmall: (word) => EAST_ASIAN.has(word) || used.some((list) => list.has(word)),
    bare: (word) => (elides ? word.replace(/^\p{L}{1,4}'(?=\p{L}{3})/u, '') : word),
  };
}

/** Names that are the same thing under another spelling, each way that cannot be taken for a common word. */
const ALIASES = {
  kubernetes: ['k8s'], k8s: ['kubernetes'],
  postgresql: ['postgres'], postgres: ['postgresql'],
  go: ['golang'],
  'c#': ['c sharp', 'csharp'],
  '.net': ['dotnet'],
  aws: ['amazon web services'], gcp: ['google cloud platform', 'google cloud'],
  'ci/cd': ['cicd', 'ci-cd'],
  'rest api': ['restful api', 'restful apis'],
  'unit testing': ['unit test', 'unit tests'],
  'test driven development': ['tdd'],
  'machine learning': ['ml'], 'artificial intelligence': ['ai'],
  'front end': ['frontend'], 'back end': ['backend'], 'full stack': ['fullstack'],
  frontend: ['front end'], backend: ['back end'], fullstack: ['full stack'],
};

/** Frameworks written with and without ".js", and by the name alone. Others ("Next", "Express") alone are plain words. */
const JS_NAME = /^(react|node|vue|angular|ember|backbone|next|nuxt|express|nest|three|d3)(?:\.js|js)?$/;
const PLAIN_JS_NAMES = new Set(['react', 'node', 'vue', 'angular', 'ember', 'backbone']);

/** Names that end in an "s" of their own. */
const NOT_PLURAL = new Set(['windows', 'sales', 'news', 'teams', 'sheets', 'docs', 'maps']);

/** "dashboards" for "dashboard" and the reverse; `keyword` as the posting cases it tells "APIs" from "AWS". */
function otherNumber(keyword) {
  const lower = keyword.toLowerCase();
  if (!/\p{L}{2}$/u.test(keyword) || NOT_PLURAL.has(lower)) return [];
  const stem = keyword.slice(0, -1);
  if (keyword.endsWith('s') && !/[sui]$/.test(stem)) {
    if (keyword.length < 5 && stem !== stem.toUpperCase()) return [];
    return [lower.slice(0, -1), ...(lower.endsWith('ies') ? [`${lower.slice(0, -3)}y`] : [])];
  }
  // A capital says a name ("Excel" is not "excels"); a word in small letters or an acronym has a plural.
  if (keyword !== lower && keyword !== keyword.toUpperCase()) return [];
  if (/[^aeiou]y$/.test(keyword)) return [`${lower.slice(0, -1)}ies`];
  return keyword.length < 3 || /s$/i.test(keyword) ? [] : [`${lower}s`];
}

/** The other spellings (lower case) that say what `keyword` says: "ReactJS" and "React" for "React.js", "APIs" for "API". */
export function otherSpellings(keyword) {
  const lower = keyword.toLowerCase();
  const js = JS_NAME.exec(lower)?.[1];
  const names = js && (js !== lower || PLAIN_JS_NAMES.has(js)) ? [`${js}.js`, `${js}js`, `${js} js`, ...(PLAIN_JS_NAMES.has(js) ? [js] : [])] : [];
  const own = Object.hasOwn(ALIASES, lower) ? ALIASES[lower] : [];
  return [...new Set([...names, ...own, ...(js ? [] : otherNumber(keyword))])].filter((w) => w !== lower);
}

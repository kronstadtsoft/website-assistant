import type { AnswerStep, Locale, Outcome, Reason, SentenceCheck } from '@website-assistant/core';
import { roCount } from '@website-assistant/core/count';
import { KEEP_TRACES_DAYS } from '@website-assistant/core/values';

const outcomes: Record<Outcome, string> = {
  answered: 'Cu răspuns',
  fallback: 'Fără răspuns',
  small_talk: 'Salut',
  off_topic: 'În afara subiectului',
  failed: 'Eroare',
};

const reasons: Record<Reason, string> = {
  shown: 'Răspunsul a trecut de toate verificările.',
  'small talk': 'A fost un salut, nu o întrebare.',
  'off topic': 'Întrebarea nu ține de subiectele site-ului.',
  'no model': 'Modelul AI nu este conectat: cheia lui lipsește sau nu mai poate fi citită.',
  'no texts': 'Nu a avut niciun text din care să răspundă.',
  'not in the texts': 'Textele nu conțin răspunsul.',
  'too long': 'Răspunsul era prea lung ca să fie verificat, deci nu a fost afișat.',
  'not supported':
    'Răspunsul nu a trecut de verificare nici după ce a fost rescris, deci nu a fost afișat.',
  withdrawn: 'Un text folosit a fost schimbat sau retras în timp ce se scria răspunsul.',
  budget: 'Limita de cheltuieli a fost atinsă.',
  error: 'A apărut o eroare. Pasul la care s-a oprit este marcat mai jos.',
};

const checks: Record<SentenceCheck, string> = {
  passed: 'Verificată',
  exact: 'Cuvânt cu cuvânt',
  'not supported': 'Nu spune același lucru ca textul',
  'no source': 'Nu vine din texte',
  'not confirmed': 'Contact neconfirmat',
  'not checked': 'Neverificată',
};

export const conversations = {
  search: 'Caută în conversații',
  all: 'Toate',
  stopped: 'Oprite de o verificare',
  language: 'Limbă',
  anyLanguage: 'Orice limbă',
  languages: { ro: 'Română', en: 'Engleză' } satisfies Record<Locale, string>,
  from: 'De la',
  until: 'Până la',
  outcome: 'Rezultat',
  outcomes,
  running: 'În lucru',
  question: 'Întrebare',
  answer: 'Răspuns',
  when: 'Când',
  opinion: 'Părere',
  helpful: 'Util',
  unhelpful: 'Nu a ajutat',
  none: 'Nicio întrebare cu aceste filtre.',
  sawContacts: 'În locul unui răspuns apare mesajul de contact.',
  sawGreeting: 'Asistentul răspunde la salut.',
  sawFailure: 'În locul unui răspuns apare mesajul că asistentul nu poate răspunde acum.',
  one: 'Conversație',
  download: 'Descarcă',
  notDownloaded: 'Fișierul nu a putut fi descărcat. Încearcă din nou.',
  /** In the name of a file that does not have all of them. */
  part: 'parțial',
  tookPart: (most: number): string =>
    `Fișierul conține doar cele mai noi ${roCount(most, 'o întrebare', 'întrebări')}. Pentru celelalte, schimbă filtrele.`,
  remove: 'Șterge conversația',
  removeAsk: 'Ștergi definitiv conversația?',
  removed: 'Conversația a fost ștearsă.',
  notRemoved: 'Conversația nu a putut fi ștearsă. Încearcă din nou.',
  deletedOn: (when: string): string => `Se șterge automat pe ${when}.`,

  why: 'De ce a răspuns așa',
  reasons,
  write: 'Scrie un text despre asta',

  sentences: 'Propozițiile scrise de model',
  checks,
  confirm:
    'Telefoanele, adresele și conturile se afișează doar dacă sunt la contacte sau într-un text scris de voi.',
  toContacts: 'Vezi contactele',
  hidden: (sign: string): string =>
    `${sign} ține locul unui telefon, link, e-mail sau cont neconfirmat de voi. Modelul nu îl vede.`,
  fromContacts: 'Din contactele asistentului',
  edit: 'Corectează textul',
  fromWebsite: 'pagină de pe site',
  seePage: 'Vezi pagina actuală',
  onScreen: 'textul de pe ecran',
  closest: 'Textele cele mai apropiate de întrebare',
  considered: (texts: number): string => `A putut citi ${roCount(texts, 'un text', 'texte')}.`,

  steps: 'Pași',
  step: {
    limits: 'Verifică limitele',
    begin: 'Citește textele',
    find: 'Caută în texte',
    'open keys': 'Deschide cheile AI',
    'hold money': 'Rezervă costul',
    write: 'Scrie',
    check: 'Verifică',
    settle: 'Înregistrează costul',
    finish: 'Salvează',
  } satisfies Record<AnswerStep, string>,
  foundBy: {
    all: 'A citit toate textele',
    meaning: 'A căutat după cuvinte și după înțeles',
    words: 'A căutat numai după cuvinte',
  },
  meaningFailed: 'căutarea după înțeles a eșuat',
  noTrace: `Pașii se păstrează ${roCount(KEEP_TRACES_DAYS, 'o zi', 'zile')}.`,
  tokens: (tokens: number): string => roCount(tokens, 'un token', 'tokeni'),
};

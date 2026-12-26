import type { KeyCheck, Provider, Region } from '@website-assistant/core';
import { roCount } from '@website-assistant/core/count';
import { SCRIPT_MINUTES } from '@website-assistant/core/values';

export const settings = {
  save: 'Salvează',
  undo: 'Renunță la modificări',
  saved: 'Setările au fost salvate.',
  savedLive: `Setările au fost salvate. Vizitatorii le văd în cel mult ${SCRIPT_MINUTES} minute.`,
  notSaved: 'Nu s-a putut salva. Ce ai scris a rămas pe ecran. Încearcă din nou.',
  clash: (fields: string): string =>
    `Un coleg a salvat între timp altceva pentru: ${fields}. Alege ce rămâne.`,
  saveMine: 'Salvează ce am scris eu',
  takeTheirs: 'Păstrează ce a scris colegul',
  fields: {
    name: 'Numele asistentului',
    locale: 'Limba principală',
    texts: 'Mesaje',
    origins: 'Adresele site-ului, câte una pe rând',
    look: 'Aspect',
    contacts: 'Contacte',
    privacyUrl: 'Link către politica de confidențialitate',
    writer: 'Scrie răspunsurile',
    judge: 'Verifică răspunsurile',
    month: 'Cel mult pe lună, în USD',
    day: 'Cel mult pe zi, în USD',
    warnAt: 'Anunță când s-a cheltuit din limita lunii, în procente',
    retentionDays: 'Păstrează conversațiile, în zile',
  },

  assistant: 'Asistentul',
  scope: 'Cu ce ajută, într-o propoziție',
  suggestions: (most: number): string => `Întrebări propuse, câte una pe rând, cel mult ${most}`,
  tooManySuggestions: (most: number): string => `Sunt cel mult ${most} întrebări.`,
  fallback: 'Ce spune când nu găsește răspunsul',
  greeting: 'Salutul de la început',
  button: 'Textul butonului care deschide chatul',
  field: 'Textul din câmpul pentru întrebare',
  alsoIn: (language: string): string => `Răspunde și în: ${language}`,

  place: 'Pe site',
  originsHelp:
    'Asistentul apare numai pe aceste adrese. Dacă site-ul se deschide și fără www, scrie ambele variante.',
  badOrigin: (line: string): string => `Nu este adresa unui site: ${line}`,
  tooManyOrigins: (most: number): string => `Sunt cel mult ${roCount(most, 'o adresă', 'adrese')}.`,
  code: 'Pune codul acesta în paginile site-ului, înainte de </body>:',
  copyCode: 'Copiază codul',
  inPage:
    'Asistentul poate sta și într-o pagină, în locul butonului din colț. Pune acest element acolo unde îl vrei:',

  contactsHelp: 'Le primește vizitatorul când asistentul nu știe răspunsul.',
  contact: (number: number): string => `Contactul ${number}`,
  contactLabel: 'Textul butonului',
  contactWhere: 'Telefon, e-mail sau pagină',
  badContact: 'Scrie un număr de telefon, o adresă de e-mail sau un link cu https://.',
  addContact: 'Adaugă un contact',
  removeContact: 'Șterge',

  models: 'Modele AI',
  prices: 'În paranteză este prețul în USD pentru un milion de tokeni, citiți și scriși.',
  noSuchModel: (id: string): string => `${id} (nu mai există)`,
  keyProblems: {
    'no key': (provider: string): string =>
      `Asistentul nu poate răspunde: nu există o cheie pentru ${provider}.`,
    'closed key': (provider: string): string =>
      `Asistentul nu poate răspunde: cheia pentru ${provider} nu mai poate fi citită. Adaug-o din nou.`,
  },
  addKey: 'Adaugă cheia',

  limits: 'Limite',
  limitsHelp: 'Când se atinge o limită, asistentul arată numai contactele, fără să mai coste.',
  retentionHelp: 'Numărul de zile se aplică conversațiilor care încep de acum înainte.',

  others: 'Alte acțiuni',
  turnOff: 'Oprește asistentul',
  turnOffAsk: `Oprești asistentul? Nu mai răspunde din acest moment, iar butonul dispare de pe site în cel mult ${SCRIPT_MINUTES} minute.`,
  turnedOff: 'Asistentul este oprit.',
  deleteSite: 'Șterge asistentul',
  deleteTitle: (name: string): string => `Ștergi asistentul ${name}?`,
  deleteBody: `Se șterg setările, textele, paginile citite, conversațiile și cheltuielile lui. Nu le mai poți recupera, nici dintr-o copie de siguranță. Butonul dispare de pe site în cel mult ${SCRIPT_MINUTES} minute.`,
  deleteName: (name: string): string => `Scrie numele lui: ${name}`,
  deleteYes: 'Șterge definitiv',
  deleted: (name: string): string => `Asistentul ${name} a fost șters.`,
};

export const newSite = {
  title: 'Asistent nou',
  add: 'Creează alt asistent',
  address: 'Adresa site-ului',
  create: 'Creează asistentul',
  created: 'Asistentul a fost creat.',
  notCreated: 'Asistentul nu a putut fi creat. Încearcă din nou.',
  taken: 'Numele este sau a fost al altui asistent. Alege altul.',
  /** What the assistant itself says until somebody changes it. */
  scope: (name: string): string => `Îți răspund la întrebări despre ${name}.`,
  fallback: 'Nu am găsit informația asta pe site.',
};

export const ai = {
  body: 'Răspunsurile sunt scrise de un model AI. Fiecare furnizor le facturează în contul firmei tale, iar cheia este legătura cu acel cont.',
  hasKey: (ending: string): string => `Cheie …${ending}`,
  closed: (ending: string): string => `Cheia …${ending} nu mai poate fi citită`,
  added: (region: string, author: string, when: string): string =>
    `${region}, adăugată de ${author}, ${when}`,
  noKey: 'Fără cheie',
  add: 'Adaugă cheia',
  replace: 'Înlocuiește',
  remove: 'Șterge',
  removeAsk: (provider: string): string =>
    `Ștergi cheia pentru ${provider}? Asistenții care folosesc un model ${provider} nu mai pot răspunde.`,
  removed: (provider: string): string => `Cheia pentru ${provider} a fost ștearsă.`,

  keyFor: (provider: string): string => `Cheia pentru ${provider}`,
  where: {
    anthropic: 'O creezi în contul firmei, pe platform.claude.com, la „API keys”.',
    openai: 'O creezi în contul firmei, pe platform.openai.com, la „API keys”.',
    mistral: 'O creezi în contul firmei, pe console.mistral.ai, la „API keys”.',
  } satisfies Record<Provider, string>,
  secret: 'Cheie',
  region: 'Unde se prelucrează textele',
  regions: { world: 'Oriunde în lume', eu: 'Uniunea Europeană' } satisfies Record<Region, string>,
  workspace: 'Workspace, numai pentru o cheie a întregii organizații',
  save: 'Verifică și salvează',
  notStored: 'Cheia nu a putut fi salvată. Încearcă din nou.',
  checks: {
    works: 'Cheia funcționează și a fost salvată.',
    refused: 'Furnizorul nu acceptă cheia. Verifică dacă ai copiat-o întreagă.',
    'needs a workspace':
      'Cheia este a întregii organizații. Scrie și în ce workspace să fie folosită.',
    'not checked': 'Cheia a fost salvată, dar furnizorul nu a răspuns la verificare.',
  } satisfies Record<KeyCheck, string>,
};

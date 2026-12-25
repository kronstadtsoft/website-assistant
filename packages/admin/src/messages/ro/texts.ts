import { roCount } from '@website-assistant/core/count';

export const texts = {
  newText: 'Text nou',
  noTexts: 'Niciun text încă. Scrie aici ce nu găsește asistentul pe site.',
  title: 'Titlu',
  body: 'Text',
  exact: 'Vizitatorii primesc textul cuvânt cu cuvânt',
  link: 'Link către pagină',
  from: 'Public de la',
  until: 'Public până la',
  changed: 'Modificat',
  state: 'Stare',
  live: 'Public',
  scheduled: 'Programat',
  ended: 'Perioada s-a încheiat',
  draft: 'Ciornă',
  ahead: 'Are modificări nepublicate',
  review: 'De verificat după restaurare',

  publish: 'Publică',
  saveDraft: 'Salvează ciorna',
  withdraw: 'Retrage',
  withdrawAsk: 'Retragi textul? Asistentul nu îl mai folosește de la următoarea întrebare.',
  published: 'Publicat. Asistentul îl folosește de la următoarea întrebare.',
  publishedFrom: (when: string): string => `Publicat. Asistentul îl folosește de la ${when}.`,
  publishedEnded: 'Publicat, dar perioada s-a încheiat, deci asistentul nu îl folosește.',
  saved: 'Ciorna a fost salvată.',
  savedOnly: 'Ciorna a fost salvată, dar nu a putut fi publicată. Încearcă din nou.',
  notSaved: 'Nu s-a putut salva. Textul tău a rămas pe ecran. Încearcă din nou.',
  gapAsk: (when: string): string =>
    `Versiunea publică nu se mai folosește de acum, iar cea nouă începe de la ${when}. Până atunci, asistentul nu are textul acesta. Ca să nu rămână o pauză, pune o dată de sfârșit la versiunea publică și scrie schimbarea într-un text nou.`,
  endedAsk: 'Data de sfârșit a trecut. Dacă publici, asistentul nu mai folosește textul acesta.',
  publishAnyway: 'Publică oricum',
  restored: (number: number): string =>
    `La restaurare nu se știe dacă versiunea ${number} mai trebuie să fie publică.`,
  publishAgain: (number: number): string => `Publică din nou versiunea ${number}`,
  allRestored: (waiting: number): string =>
    waiting === 1
      ? 'După restaurare, un text care era public așteaptă o decizie.'
      : `După restaurare, ${roCount(waiting, '', 'texte')} care erau publice așteaptă o decizie.`,
  publishAll: 'Publică-le pe toate ca înainte',
  publishedVersion: (number: number): string => `Versiunea ${number} a fost publicată din nou.`,
  publishedAll: 'Textele sunt din nou ca înainte de restaurare.',
  publishedSome: (done: number, all: number): string =>
    `Texte publicate din nou: ${done} din ${all}. Celelalte așteaptă încă o decizie.`,
  keepDraft: 'Lasă-l nepublicat',
  keptDraft: 'Textul rămâne nepublicat.',
  withdrawn: 'Textul a fost retras.',

  tooLong: (tooMany: number): string =>
    `Este prea lung cu ${roCount(tooMany, 'un caracter', 'caractere')}. Scurtează-l sau împarte-l în mai multe texte.`,
  badLink: 'Linkul trebuie să înceapă cu https:// și să nu aibă spații.',
  badEnd: 'Data de sfârșit trebuie să fie după cea de început.',
  halfDate:
    'Data nu este completă sau nu există. Scrie ziua, luna, anul și ora, sau golește câmpul.',

  tryOut: 'Încearcă o întrebare',
  ask: 'Întreabă',
  answering: 'Caută răspunsul în texte…',
  askedAt: (time: string): string => `Întrebat pe ${time}.`,
  notAnswered: 'Întrebarea nu a primit răspuns. Încearcă din nou.',

  versions: 'Versiuni',
  version: (number: number): string => `Versiunea ${number}`,
  compare: (number: number): string => `Ce s-a schimbat față de versiunea ${number}`,
  same: 'Textul este identic.',
  takeVersion: 'Folosește această versiune',
  takeAsk: 'Ce ai scris și nu ai salvat se pierde. Folosești versiunea aceasta?',
  back: 'Înapoi la text',
  conflict: (number: number): string =>
    `Cineva a salvat între timp versiunea ${number}. Compară înainte de a salva.`,
  notPublished: (mine: number): string =>
    `Textul tău este salvat ca versiunea ${mine}, dar nu este publicat: un coleg a schimbat între timp ce văd vizitatorii. Uită-te cum este acum și publică din nou dacă este cazul.`,
  newer: (number: number, who: string): string =>
    `S-a încărcat versiunea ${number}, salvată de ${who}.`,
  overwrite: 'Salvează versiunea mea',
  rescue: 'Textul tău nu este salvat',
  rescueBody:
    'Contul tău nu mai are dreptul să scrie texte. Copiază textul înainte să pleci de aici și trimite-l unui coleg care poate să îl salveze.',
  rescueCopy: 'Copiază textul',
};

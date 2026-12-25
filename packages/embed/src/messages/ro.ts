// Scrise în română. Fiecare limbă are fișierul ei, cu aceleași chei.
import { roCount } from '@website-assistant/core/count';

/** The button and its window. Every page of the site loads them, so they are apart from the others. */
export const roWindow = {
  open: 'Întreabă',
  opening: 'Se deschide…',
  close: 'Închide',
  frame: (site: string): string => `Asistentul AI ${site}`,
  unavailable: 'Asistentul nu poate răspunde acum.',
};

/** The chat. */
export const ro = {
  language: 'Română',
  assistant: 'Asistent AI',
  notice: 'Vorbești cu un asistent AI.',
  privacy: 'Confidențialitate',
  suggestions: 'Întrebări frecvente',
  question: 'Întrebarea ta',
  send: 'Trimite',
  waiting: 'Caut în informațiile de pe site…',
  cancel: 'Renunță',
  cancelled: 'Ai renunțat la întrebarea asta.',
  deleted: 'Conversația a fost ștearsă înainte să vină răspunsul.',
  source: (amount: number): string => (amount === 1 ? 'Sursă' : 'Surse'),
  newTab: '(se deschide în altă filă)',
  contact: 'Contact',
  helpful: 'Util',
  unhelpful: 'Nu mă ajută',
  hello: 'Bună! Cu ce te ajut?',
  menu: 'Opțiuni',
  startOver: 'Conversație nouă',
  save: 'Descarcă conversația',
  saved: (when: string): string => `Conversație cu asistentul AI, descărcată pe ${when}`,
  you: 'Tu',
  remove: 'Șterge conversația',
  removeAsk: 'Ștergi toate mesajele din conversația asta? Nu le mai poți recupera.',
  removeYes: 'Șterge',
  removeNo: 'Păstrează',
  removed: 'Conversația a fost ștearsă.',
  removeFailed: 'Ștergerea nu a reușit. Încearcă din nou.',
  kept: (days: number): string => `Conversația se păstrează ${roCount(days, 'o zi', 'zile')}.`,
  before: (days: number): string =>
    `Conversațiile anterioare se șterg automat după ${roCount(days, 'o zi', 'zile')}.`,
  beforeRemove: 'Șterge-le acum',
  beforeRemoved: 'Conversațiile anterioare au fost șterse.',
  newAnswer: 'Răspuns nou',
  left: (amount: number): string =>
    amount < 0
      ? `Cu ${roCount(-amount, 'un caracter', 'caractere')} peste limită`
      : `Mai poți scrie ${roCount(amount, 'un caracter', 'caractere')}`,
  retry: 'Încearcă din nou',
  tooMany: 'Ai trimis multe întrebări într-un timp scurt. Încearcă din nou peste un minut.',
  offline: 'Nu ai conexiune la internet.',
  missing: 'Asistentul nu este disponibil.',
};

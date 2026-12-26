import { roCount } from '@website-assistant/core/count';
import { KEEP_PAGES_DAYS, MAX_WEBSITE } from '@website-assistant/core/values';

export const website = {
  lead: 'Asistentul citește automat paginile site-ului și răspunde pe baza lor. Le citește din nou în fiecare zi sau în fiecare săptămână.',
  none: 'Asistentul nu citește încă niciun site.',
  address: 'Adresa site-ului',
  badAddress: 'Scrie o adresă, de exemplu www.exemplu.ro.',
  start: 'Citește site-ul',
  readNow: 'Citește acum',
  change: 'Modifică',
  changing: 'Citirea site-ului',
  rhythm: 'Cât de des',
  rhythms: { day: 'În fiecare zi', week: 'În fiecare săptămână' },
  leaveOut: 'Pagini excluse',
  leaveOutHelp:
    'Scrie câte o adresă pe fiecare rând. /oferta exclude o singură pagină, /blog/* exclude tot ce începe așa.',
  badRule: (line: string): string =>
    `„${line}” nu este o pagină a site-ului. Scrie adresa ei, de exemplu /oferta, sau un început urmat de *, de exemplu /blog/*.`,
  longRule: `Un rând poate avea cel mult ${roCount(MAX_WEBSITE.address, 'un caracter', 'caractere')}, iar o literă cu diacritice se numără ca șase. Scrie doar începutul adresei, urmat de *, de exemplu /blog/*.`,
  tooManyRules: `Se pot exclude cel mult ${roCount(MAX_WEBSITE.leaveOut, 'o adresă', 'adrese')}. Pentru paginile care încep la fel ajunge una singură, de exemplu /blog/*.`,
  save: 'Salvează',
  saved: 'S-a salvat. Citirea începe în curând.',
  notSaved: 'Nu s-a putut salva. Încearcă din nou.',
  showNow: 'Arată setările actuale',
  stop: 'Oprește citirea',
  stopAsk:
    'Oprești citirea site-ului? Paginile citite se șterg, iar asistentul răspunde numai din texte.',
  stopped: 'Asistentul nu mai citește site-ul.',

  soon: 'Citirea începe în curând.',
  reading: (since: string): string => `Se citește acum, din ${since}.`,
  last: (at: string, next: string): string => `Citit pe ${at}. Următoarea citire: ${next}.`,
  next: (at: string): string => `Următoarea citire: ${at}.`,
  failing: 'Nu se poate citi',
  failingSince: (at: string): string => `Din ${at}, asistentul nu reușește să citească site-ul.`,
  stillUsed: `Folosește în continuare textele citite anterior, cel mult ${roCount(KEEP_PAGES_DAYS, 'o zi', 'zile')} de la ultima citire reușită.`,
  /** There can be more of them than were counted. */
  tooMany: (amount: number): string =>
    `S-a atins limita de citire. ${amount === 1 ? 'A rămas' : 'Au rămas'} cel puțin ${roCount(amount, 'o pagină necitită', 'pagini necitite')}. Exclude ce nu contează, ca să rămână loc pentru restul.`,

  search: 'Caută o pagină',
  all: 'Toate paginile',
  groups: { used: 'Folosite', problem: 'Cu probleme', 'left out': 'Excluse' },
  group: (name: string, amount: string): string => `${name} (${amount})`,
  nothingFound: 'Nicio pagină nu se potrivește.',
  found: (amount: string): string => `Pagini găsite: ${amount}`,
  page: 'Pagină',
  state: 'Stare',
  changed: 'Text schimbat',

  states: {
    waiting: 'Încă necitită',
    read: 'Folosită',
    'left out': 'Exclusă',
    moved: 'Mutată',
    copy: 'Se repetă',
    'not allowed': 'Citire interzisă',
    'not a page': 'Fișier',
    'too large': 'Prea lungă',
    'no text': 'Fără text',
    missing: 'Nu există',
    refused: 'Acces refuzat',
    failed: 'Nu răspunde',
  },
  /** What it means, and what can be done. */
  explained: {
    waiting: 'Asistentul nu a citit încă pagina.',
    'left out': 'Pagina este exclusă printr-o regulă din setări.',
    moved: 'Adresa duce la altă pagină.',
    copy: 'Pagina are același conținut ca altă pagină sau indică o altă adresă principală.',
    'not allowed':
      'Site-ul cere programelor să nu citească pagina (robots.txt sau „noindex”) ori pagina cere autentificare. Cine se ocupă de site poate schimba asta.',
    'not a page':
      'Asistentul citește numai pagini web, nu și fișiere precum PDF. Ce contează din fișier se poate scrie ca text.',
    'too large':
      'Pagina are prea mult text. Ce contează din ea se poate scrie ca text, în secțiunea Texte.',
    'no text':
      'Asistentul nu găsește text în pagină, de exemplu pentru că totul este în imagini sau apare numai în browser. Ce contează se poate scrie ca text, în secțiunea Texte.',
    missing: 'Site-ul trimite la această adresă, dar aici nu este nicio pagină.',
    refused:
      'Site-ul nu lasă asistentul să citească pagina. Cine se ocupă de site poate permite accesul pentru „WebsiteAssistant”.',
    failed:
      'La ultima încercare, pagina nu a răspuns sau nu s-a încărcat complet. Asistentul încearcă din nou.',
  },
  leftOutBy: (rules: string[]): string =>
    `Pagina este exclusă prin ${rules.length === 1 ? 'regula' : 'regulile'} ${rules.join(', ')}.`,
  readAt: (at: string): string => `Citită pe ${at}`,
  changedAt: (at: string): string => `Text schimbat pe ${at}`,
  takeOut: 'Nu o folosi',
  takenOut: 'Asistentul nu mai folosește pagina.',
  takeBack: 'Folosește-o din nou',
  takenBack: 'Asistentul folosește din nou pagina după următoarea citire, care începe în curând.',
};

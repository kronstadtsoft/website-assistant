// What an alert says, in the e-mail, in the webhook and in the panel.
import { type AlertKind, type Chore, known, type Locale } from '../shared/values.ts';

const DATES: Record<Locale, string> = { ro: 'ro', en: 'en-GB' };

interface Words {
  /** Without the name of the site, which stands before it. */
  title: Record<AlertKind, string>;
  /** `at` is when it happened, or was noticed. */
  body: Record<AlertKind, (detail: string, at: number) => string>;
  chores: Record<Chore, string>;
}

const ro: Words = {
  title: {
    'near cap': 'Limita de cheltuieli pe lună este aproape atinsă',
    'month cap': 'Limita de cheltuieli pe lună a fost atinsă',
    'day cap': 'Limita de cheltuieli pe zi a fost atinsă',
    failing: 'Multe întrebări se încheie cu eroare',
    'no model': 'Asistentul nu poate folosi modelul AI',
    'late chore': 'O operațiune automată nu mai funcționează',
    website: 'Site-ul nu mai poate fi citit',
    test: 'Alertă de probă',
  },
  body: {
    'near cap': (percent, at) =>
      `S-a cheltuit cel puțin ${percent}% din limita pentru ${monthName('ro', at)}. Când este atinsă, vizitatorii primesc doar mesajul de contact.`,
    'month cap': (cap, at) =>
      `Limita de ${cap} USD pe lună a fost atinsă în ${monthName('ro', at)}. Până la sfârșitul acelei luni, vizitatorii primesc mesajul de contact în locul răspunsurilor care ar trece de ea. Limita se poate mări în setări.`,
    'day cap': (cap, at) =>
      `Limita de ${cap} USD pe zi a fost atinsă pe ${dayAt('ro', at)}. Până la sfârșitul acelei zile, vizitatorii primesc mesajul de contact în locul răspunsurilor care ar trece de ea. Limita se poate mări în setări.`,
    failing: () =>
      'Cel puțin jumătate dintre ultimele întrebări s-au încheiat cu eroare. Cauza se vede în conversații.',
    'no model': () =>
      'Cheia furnizorului AI lipsește sau nu poate fi deschisă, ori modelul ales nu mai există. Până se rezolvă, vizitatorii primesc doar mesajul de contact.',
    'late chore': (chore) =>
      `Nu s-a mai încheiat la timp: ${known(ro.chores, chore) ?? chore}. Cauza se vede în jurnalul tehnic al instalării.`,
    website: () =>
      'De cel puțin două zile, asistentul nu a mai putut citi nicio pagină a site-ului. Până la 30 de zile, răspunde în continuare din textele citite ultima dată.',
    test: () => 'Cineva a verificat dacă alertele ajung.',
  },
  chores: {
    'go on with backups': 'crearea sau restaurarea copiilor de siguranță',
    'read websites': 'citirea site-urilor',
    'look for trouble': 'verificarea pentru alerte',
    'learn texts': 'pregătirea căutării în texte',
    'delete what is old': 'ștergerea datelor expirate',
    'begin a backup': 'copia de siguranță de noapte',
  },
};

const en: Words = {
  title: {
    'near cap': 'The monthly spending limit is almost reached',
    'month cap': 'The monthly spending limit is reached',
    'day cap': 'The daily spending limit is reached',
    failing: 'Many questions end with an error',
    'no model': 'The assistant cannot use its AI model',
    'late chore': 'An automatic task no longer works',
    website: 'The website can no longer be read',
    test: 'Test alert',
  },
  body: {
    'near cap': (percent, at) =>
      `At least ${percent}% of the limit for ${monthName('en', at)} is spent. Once it is reached, visitors only get the contact message.`,
    'month cap': (cap, at) =>
      `The limit of ${cap} USD a month was reached in ${monthName('en', at)}. Until the end of that month, visitors get the contact message in place of answers that would go over it. You can raise the limit in the settings.`,
    'day cap': (cap, at) =>
      `The limit of ${cap} USD a day was reached on ${dayAt('en', at)}. Until the end of that day, visitors get the contact message in place of answers that would go over it. You can raise the limit in the settings.`,
    failing: () =>
      'At least half of the latest questions ended with an error. The conversations show the cause.',
    'no model': () =>
      'The key of the AI provider is missing or cannot be opened, or the chosen model no longer exists. Until that is fixed, visitors only get the contact message.',
    'late chore': (chore) =>
      `It has not finished in time: ${known(en.chores, chore) ?? chore}. The technical log of the installation shows the cause.`,
    website: () =>
      'For at least two days, the assistant has not been able to read any page of the website. For up to 30 days, it goes on answering from the texts that it read last.',
    test: () => 'Somebody checked whether alerts arrive.',
  },
  chores: {
    'go on with backups': 'making or restoring backups',
    'read websites': 'reading the websites',
    'look for trouble': 'checking for alerts',
    'learn texts': 'preparing the search in the texts',
    'delete what is old': 'deleting expired data',
    'begin a backup': 'the nightly backup',
  },
};

const WORDS: Record<Locale, Words> = { ro, en };

/** A limit is for a day or a month in UTC. */
function dayAt(locale: Locale, at: number): string {
  return new Intl.DateTimeFormat(DATES[locale], { dateStyle: 'long', timeZone: 'UTC' }).format(at);
}

function monthName(locale: Locale, at: number): string {
  const month = { month: 'long', year: 'numeric', timeZone: 'UTC' } as const;
  return new Intl.DateTimeFormat(DATES[locale], month).format(at);
}

export function alertText(
  locale: Locale,
  { kind, detail, at }: { kind: AlertKind; detail: string | null; at: number },
): { title: string; body: string } {
  const { title, body } = WORDS[locale];
  return { title: title[kind], body: body[kind](detail ?? '', at) };
}

export function choreName(locale: Locale, chore: Chore): string {
  return WORDS[locale].chores[chore];
}

// Plain lists and limits with no dependencies, so that a page in a browser can use them too.
export const LOCALES = ['ro', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const ROLES = ['owner', 'administrator', 'editor', 'viewer'] as const;

/** The language of a tag such as `en-GB`, if it is one of these. */
export function localeIn(
  tag: string | null | undefined,
  locales: readonly Locale[],
): Locale | undefined {
  const language = tag?.toLowerCase().split('-')[0];
  return locales.find((locale) => locale === language);
}

/** The languages that a site has its own words in. */
export function localesOf({ texts }: { texts: Partial<Record<Locale, unknown>> }): Locale[] {
  return LOCALES.filter((locale) => texts[locale] !== undefined);
}

/** `failed` is not final: the visitor can send the same question again. */
export const OUTCOMES = ['answered', 'fallback', 'small_talk', 'off_topic', 'failed'] as const;
export type Outcome = (typeof OUTCOMES)[number];
/** What the next answer of the same chat can refer to. */
export const REMEMBERED = ['answered', 'fallback'] as const satisfies Outcome[];

/** What decided about an answer. */
export const REASONS = [
  'shown',
  'small talk',
  'off topic',
  'no texts',
  'no model',
  'not in the texts',
  'too long',
  'not supported',
  'withdrawn',
  'budget',
  'error',
] as const;
export type Reason = (typeof REASONS)[number];
/** The model wrote an answer, and a check kept it from the visitor. */
export const STOPPED_BY_A_CHECK: readonly Reason[] = ['too long', 'not supported'];

/**
 * What the checks say about one sentence of an answer. "not confirmed": it holds a phone number, an address or an
 * account that only the website has, where a stranger may have written it.
 */
export const SENTENCE_CHECKS = [
  'passed',
  /** A whole text of the team, shown word for word. */
  'exact',
  'not supported',
  'no source',
  'not confirmed',
  /** Another sentence of the same answer had already failed. */
  'not checked',
] as const;
export type SentenceCheck = (typeof SENTENCE_CHECKS)[number];

/** What happens between a question and its answer. A trace has the time of each of them. */
const ANSWER_STEPS = [
  'limits',
  'begin',
  'find',
  'open keys',
  'hold money',
  'write',
  'check',
  'settle',
  'finish',
] as const;
export type AnswerStep = (typeof ANSWER_STEPS)[number];

/** The companies whose AI models a site can use. */
export const PROVIDERS = ['anthropic', 'openai', 'mistral'] as const;
export type Provider = (typeof PROVIDERS)[number];
export const PROVIDER_NAMES: Record<Provider, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  mistral: 'Mistral',
};
/** Where a provider answers from. */
export const REGIONS = ['world', 'eu'] as const;
export type Region = (typeof REGIONS)[number];

/** Why a visitor's question gets no answer. */
export const CHAT_REFUSALS = [
  'empty',
  'too long',
  'too many',
  /** This question, or another one of the conversation, is being answered. */
  'busy',
  /** This conversation takes no questions, and nothing of this one was stored. A new conversation can take it. */
  'closed',
  /** The conversation was deleted while the answer was written. */
  'deleted',
  'unavailable',
] as const;
export type ChatRefusal = (typeof CHAT_REFUSALS)[number];

/** Where the assistant knows something from: a text that staff wrote, or a page of the website. */
export const SOURCES = ['text', 'page'] as const;
export type Source = (typeof SOURCES)[number];

/** What came of reading a page of a website. */
export const PAGE_STATES = [
  /** Nobody has read it yet. */
  'waiting',
  'read',
  /** Staff do not want it. */
  'left out',
  /** Another address has its text. */
  'moved',
  'copy',
  /** The website asks machines not to read it. */
  'not allowed',
  /** Such as a picture or a PDF. */
  'not a page',
  'too large',
  /** Such as a page that has only pictures. */
  'no text',
  'missing',
  /** The website turned us away. */
  'refused',
  'failed',
] as const;
export type PageState = (typeof PAGE_STATES)[number];

/** How often a website is read. */
export const RHYTHMS = ['day', 'week'] as const;
export type Rhythm = (typeof RHYTHMS)[number];
/** What the assistant takes from one website. */
export const MAX_WEBSITE = {
  /** Letters. */
  address: 500,
  body: 100_000,
  /** Letters of all its pages together. A search looks at all of them, in the memory and the time of one request. */
  all: 2_000_000,
  /** How many of them. */
  leaveOut: 30,
  found: 2000,
  /** Of those that it lists itself, so that there is room for the ones that its pages lead to. */
  listed: 1500,
  read: 500,
};

/** What the timer does. */
export const CHORES = [
  'go on with backups',
  'read websites',
  'learn texts',
  'look for trouble',
  'delete what is old',
  'begin a backup',
] as const;
export type Chore = (typeof CHORES)[number];

/** What people hear of without looking for it. */
export const ALERT_KINDS = [
  'near cap',
  /** A question got no answer because of it. */
  'month cap',
  'day cap',
  'failing',
  'no model',
  'late chore',
  /** Nothing of it can be read any more. */
  'website',
  /** Somebody asked for it, to see whether alerts arrive. */
  'test',
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

/** Stands for the number of a revision when a text was tried before it was saved. */
export const ON_SCREEN = 0;

/** How many entries a list shows at once. */
export const PAGE_SIZE = 50;
/** How many questions somebody can take along at once. So many fit in the memory of a Worker, however long they are. */
export const MAX_EXPORT = 5000;

/** How many letters a question can have. */
export const MAX_QUESTION = 1000;
/** What the settings of a site can hold: letters, unless it says something else. */
export const MAX_SETTINGS = {
  name: 80,
  greeting: 60,
  scope: 200,
  suggestion: 120,
  fallback: 500,
  button: 30,
  field: 60,
  contactLabel: 60,
  link: 300,
  /** How many of them. */
  suggestions: 3,
  origins: 50,
  contacts: 5,
  capUsd: 100_000,
  retentionDays: 365,
};
/** How many letters each part of a text can have. A visitor reads an `exact` one whole, in a small window. */
export const MAX_TEXT = { title: 200, body: 20_000, exact: 2000, url: 500 };
/** How many letters the name and the address of a person can have. */
export const MAX_MEMBER = { name: 80, email: 200 };
/** How many letters somebody can search for. */
export const MAX_SEARCH = 200;

/** How long a browser keeps the script on a site. So long it can take until visitors get new settings. */
export const SCRIPT_MINUTES = 5;

/** How long a trace is kept. */
export const KEEP_TRACES_DAYS = 30;
/** While nobody can read a page of the website, visitors still get its last text for so long. */
export const KEEP_PAGES_DAYS = 30;
/** How long the panel remembers who changed what. */
export const KEEP_AUDIT_DAYS = 365;

/** How long an alert is remembered. Longer than a month, because some are sent once a month. */
export const KEEP_ALERTS_DAYS = 90;

/** Money is counted in billionths of a dollar. */
export const NANO_PER_USD = 1_000_000_000;
export function inNanoUsd(usd: number): number {
  return Math.round(usd * NANO_PER_USD);
}

/** What stands under a name that may come from another version. Undefined when nothing does. */
export function known<T>(all: Readonly<Record<string, T>>, name: string): T | undefined {
  return Object.hasOwn(all, name) ? all[name] : undefined;
}

const WEB_ADDRESS = /^https:\/\/\S+$/u;
/** The address of a page that everybody can open safely. */
export function isWebAddress(text: string): boolean {
  return WEB_ADDRESS.test(text) && URL.canParse(text);
}

const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1)$|\.localhost$/u;
/** A star or a semicolon would change the rules that the browser gets. */
const PLAIN_HOST = /^[a-z0-9.-]+(?::\d+)?$/u;
/** An origin as a browser sends it: scheme and host, no path. Plain http only for a computer's own address. */
export function isOrigin(text: string): boolean {
  if (!URL.canParse(text)) {
    return false;
  }
  const url = new URL(text);
  const secure = url.protocol === 'https:';
  const local = url.protocol === 'http:' && LOCAL_HOST.test(url.hostname);
  return url.origin === text && PLAIN_HOST.test(url.host) && (secure || local);
}

/** The origin of an address, also when there is more behind it. Null when it is not one that `isOrigin` takes. */
export function originOf(address: string): string | null {
  const origin = URL.canParse(address) ? new URL(address).origin : '';
  return isOrigin(origin) ? origin : null;
}

const E_MAIL = /^mailto:[^\s@]+@[^\s@]+$/u;
const PHONE = /^tel:\+?(?:[ ().-]*\d){3,15}[ ()-]*$/u;
/** Only links that open a page, an e-mail or a call. */
export function isSafeLink(text: string): boolean {
  return isWebAddress(text) || E_MAIL.test(text) || PHONE.test(text);
}

/** What a person opens who was let in. The token is behind the "#", so that no server and no log ever sees it. */
export function invitationLink(origin: string, token: string): string {
  return `${origin}/welcome#${token}`;
}

/** What the models read, and staff see, in place of a contact that the team has not confirmed. */
export const UNCONFIRMED = '▮';

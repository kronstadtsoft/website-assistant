import { enCount } from '@website-assistant/core/count';
import { KEEP_PAGES_DAYS, MAX_WEBSITE } from '@website-assistant/core/values';
import type { Messages } from '../messages.ts';

export const website: Messages['website'] = {
  lead: 'The assistant reads the pages of the website by itself and answers from them. It reads them again every day or every week.',
  none: 'The assistant does not read a website yet.',
  address: 'Address of the website',
  badAddress: 'Enter an address, such as www.example.com.',
  start: 'Read the website',
  readNow: 'Read now',
  change: 'Change',
  changing: 'Reading the website',
  rhythm: 'How often',
  rhythms: { day: 'Every day', week: 'Every week' },
  leaveOut: 'Excluded pages',
  leaveOutHelp:
    'Write one address on each line. /offer excludes a single page, /blog/* excludes all that begins like this.',
  badRule: (line) =>
    `“${line}” is not a page of the website. Write its address, such as /offer, or a beginning followed by *, such as /blog/*.`,
  longRule: `A line can have at most ${MAX_WEBSITE.address} characters, and a letter such as “ș” counts as six. Write only the beginning of the address, followed by *, such as /blog/*.`,
  tooManyRules: `At most ${MAX_WEBSITE.leaveOut} addresses can be excluded. For pages that begin alike, one is enough, such as /blog/*.`,
  save: 'Save',
  saved: 'Saved. The reading begins soon.',
  notSaved: 'It could not be saved. Try again.',
  showNow: 'Show the current settings',
  stop: 'Stop reading the website',
  stopAsk:
    'Stop reading the website? The pages are deleted, and the assistant answers only from the texts.',
  stopped: 'The assistant no longer reads the website.',

  soon: 'The reading begins soon.',
  reading: (since) => `Being read now, since ${since}.`,
  last: (at, next) => `Read on ${at}. Next reading: ${next}.`,
  next: (at) => `Next reading: ${at}.`,
  failing: 'Cannot be read',
  failingSince: (at) => `The assistant has not been able to read the website since ${at}.`,
  stillUsed: `It still uses the texts that it read before, for at most ${enCount(KEEP_PAGES_DAYS, 'one day', 'days')} after the last successful reading.`,
  tooMany: (amount) =>
    `The reading limit was reached. At least ${enCount(amount, 'one page was', 'pages were')} not read. Exclude what does not matter, so that there is room for the rest.`,

  search: 'Find a page',
  all: 'All pages',
  groups: { used: 'Used', problem: 'With problems', 'left out': 'Excluded' },
  group: (name, amount) => `${name} (${amount})`,
  nothingFound: 'No page matches.',
  found: (amount) => `Pages found: ${amount}`,
  page: 'Page',
  state: 'State',
  changed: 'Text changed',

  states: {
    waiting: 'Not read yet',
    read: 'Used',
    'left out': 'Excluded',
    moved: 'Moved',
    copy: 'Repeated',
    'not allowed': 'Reading forbidden',
    'not a page': 'File',
    'too large': 'Too long',
    'no text': 'No text',
    missing: 'Does not exist',
    refused: 'Access refused',
    failed: 'No answer',
  },
  explained: {
    waiting: 'The assistant has not read the page yet.',
    'left out': 'The page is excluded by a rule in the settings.',
    moved: 'The address leads to another page.',
    copy: 'The page has the same content as another page, or names another address as its main one.',
    'not allowed':
      'The website asks programs not to read the page (robots.txt or “noindex”), or the page needs a login. Whoever runs the website can change that.',
    'not a page':
      'The assistant reads only web pages, not files such as PDFs. What matters in the file can be written as a text.',
    'too large': 'The page has too much text. What matters in it can be written under Texts.',
    'no text':
      'The assistant finds no text on the page, for example because everything is in pictures or appears only in a browser. What matters can be written under Texts.',
    missing: 'The website leads to this address, but there is no page here.',
    refused:
      'The website does not let the assistant read the page. Whoever runs the website can allow “WebsiteAssistant”.',
    failed:
      'The last time, the page did not answer or did not load completely. The assistant tries again.',
  },
  leftOutBy: (rules) =>
    `The page is excluded by the ${rules.length === 1 ? 'rule' : 'rules'} ${rules.join(', ')}.`,
  readAt: (at) => `Read on ${at}`,
  changedAt: (at) => `Text changed on ${at}`,
  takeOut: 'Do not use it',
  takenOut: 'The assistant no longer uses the page.',
  takeBack: 'Use it again',
  takenBack: 'The assistant uses the page again after the next reading, which begins soon.',
};

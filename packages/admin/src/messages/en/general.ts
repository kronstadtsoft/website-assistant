import { enCount } from '@website-assistant/core/count';
import type { Messages } from '../messages.ts';

export const general: Messages['general'] = {
  site: 'Site',
  menu: 'Menu',
  toContent: 'Skip to the content',
  overview: 'Home',
  texts: 'Texts',
  website: 'Website',
  conversations: 'Conversations',
  people: 'People',
  alerts: 'Alerts',
  history: 'History',
  backups: 'Backups',
  look: 'Look',
  settings: 'Settings',
  ai: 'AI providers',
  loading: 'Loading…',
  failed: 'This could not be loaded.',
  retry: 'Try again',
  maybeOld: 'What you see below may be old.',
  offline: 'You are not connected to the internet.',
  notDone: 'That did not work. Try again.',
  notKnown:
    'The server did not answer in time, so it is not known whether the change was made. Look at how it is now before you try again.',
  closeMessage: 'Close the message',
  cancel: 'Cancel',
  close: 'Close',
  more: 'Show more',
  copy: 'Copy',
  copied: 'Copied',
  notCopied: 'This could not be copied. Select the text and copy it.',
  tooLong: (tooMany) => `This is ${enCount(tooMany, 'one character', 'characters')} too long.`,
  leave: 'You have unsaved changes. Leave this page?',
  leaveYes: 'Leave the page',

  broken: 'This page could not be opened',
  brokenBody:
    'There may be a newer version of the panel. Load the page again. If that does not help, tell an administrator.',
  loadAgain: 'Load again',

  empty: 'The first assistant',
  emptyBody: 'There is no assistant yet. An administrator can create one.',
  orRestore: 'Or restore a backup',

  stopped: 'The assistant is off',
  stoppedBody: 'Visitors do not see it on the site. Check the settings, then turn it on.',
  stoppedAfterRestore:
    'After a restore it stays off. Check the settings below, and what you have spent at the AI provider. For each day since the backup, the daily limit counts as spent. So today it answers only if you raise the limits.',
  name: 'Name',
  addresses: 'Sites',
  contacts: 'Contacts',
  limits: 'Spending',
  limit: (day, month) => `at most ${day} a day and ${month} a month`,
  none: 'none',
  startWithThese: 'Turn on with these settings',
  settingsUsed: 'The assistant is on.',
};

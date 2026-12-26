import type { Messages } from '../messages.ts';
import { account, signIn, welcome } from './account.ts';
import { alerts } from './alerts.ts';
import { backups } from './backups.ts';
import { conversations } from './conversations.ts';
import { general } from './general.ts';
import { look } from './look.ts';
import { overview } from './overview.ts';
import { history, people } from './people.ts';
import { refused } from './refused.ts';
import { ai, newSite, settings } from './settings.ts';
import { texts } from './texts.ts';
import { usage } from './usage.ts';
import { website } from './website.ts';

export const en: Messages = {
  language: 'English',
  dates: 'en-GB',
  general,
  refused,
  signIn,
  welcome,
  account,
  texts,
  conversations,
  people,
  history,
  alerts,
  backups,
  overview,
  usage,
  website,
  look,
  settings,
  newSite,
  ai,
};

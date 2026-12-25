import { enCount } from '@website-assistant/core/count';
import type { ChatMessages } from './messages.ts';
import type { WindowMessages } from './window-messages.ts';

/** The button and its window. Every page of the site loads them, so they are apart from the others. */
export const enWindow: WindowMessages = {
  open: 'Ask us',
  opening: 'Opening…',
  close: 'Close',
  frame: (site) => `${site} AI assistant`,
  unavailable: 'The assistant cannot answer right now.',
};

/** The chat. */
export const en: ChatMessages = {
  language: 'English',
  assistant: 'AI assistant',
  notice: 'You are talking to an AI assistant.',
  privacy: 'Privacy',
  suggestions: 'Common questions',
  question: 'Your question',
  send: 'Send',
  waiting: 'Searching the information on this site…',
  cancel: 'Cancel',
  cancelled: 'You cancelled this question.',
  deleted: 'The conversation was deleted before the answer came.',
  source: (amount) => (amount === 1 ? 'Source' : 'Sources'),
  newTab: '(opens in a new tab)',
  contact: 'Contact',
  helpful: 'Helpful',
  unhelpful: 'Not helpful',
  hello: 'Hello! What would you like to know?',
  menu: 'Options',
  startOver: 'New conversation',
  save: 'Download conversation',
  saved: (when) => `Conversation with the AI assistant, downloaded on ${when}`,
  you: 'You',
  remove: 'Delete conversation',
  removeAsk: 'Delete all messages in this conversation? You cannot get them back.',
  removeYes: 'Delete',
  removeNo: 'Keep',
  removed: 'The conversation was deleted.',
  removeFailed: 'Deleting did not work. Try again.',
  kept: (days) => `This conversation is kept for ${enCount(days, 'one day', 'days')}.`,
  before: (days) =>
    `Earlier conversations are deleted automatically after ${enCount(days, 'one day', 'days')}.`,
  beforeRemove: 'Delete them now',
  beforeRemoved: 'The earlier conversations were deleted.',
  newAnswer: 'New answer',
  left: (amount) =>
    amount < 0
      ? `${enCount(-amount, 'one character', 'characters')} over the limit`
      : `${enCount(amount, 'one character', 'characters')} left`,
  retry: 'Try again',
  tooMany: 'You sent many questions in a short time. Try again in a minute.',
  offline: 'You are not connected to the internet.',
  missing: 'This assistant is not available.',
};

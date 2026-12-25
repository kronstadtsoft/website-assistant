import { enCount } from '@website-assistant/core/count';
import type { Messages } from '../messages.ts';

export const texts: Messages['texts'] = {
  newText: 'New text',
  noTexts: 'No texts yet. Write here what the assistant does not find on the website.',
  title: 'Title',
  body: 'Text',
  exact: 'Visitors get this text word for word',
  link: 'Link to the page',
  from: 'Live from',
  until: 'Live until',
  changed: 'Changed',
  state: 'State',
  live: 'Live',
  scheduled: 'Scheduled',
  ended: 'Period has ended',
  draft: 'Draft',
  ahead: 'Has unpublished changes',
  review: 'Check after the restore',

  publish: 'Publish',
  saveDraft: 'Save draft',
  withdraw: 'Withdraw',
  withdrawAsk: 'Withdraw this text? The assistant stops using it from the next question on.',
  published: 'Published. The assistant uses it from the next question on.',
  publishedFrom: (when) => `Published. The assistant uses it from ${when} on.`,
  publishedEnded: 'Published, but its period has ended, so the assistant does not use it.',
  saved: 'The draft was saved.',
  savedOnly: 'The draft was saved, but it could not be published. Try again.',
  notSaved: 'This could not be saved. Your text is still on the screen. Try again.',
  gapAsk: (when) =>
    `The live version stops now, and the new one starts on ${when}. Until then the assistant does not have this text. To avoid the gap, give the live version an end date and write the change in a new text.`,
  endedAsk: 'The end date has passed. If you publish, the assistant no longer uses this text.',
  publishAnyway: 'Publish anyway',
  restored: (number) =>
    `After the restore, nobody can tell whether version ${number} should still be live.`,
  publishAgain: (number) => `Publish version ${number} again`,
  allRestored: (waiting) =>
    `After the restore, ${enCount(waiting, 'one text that was live waits', 'texts that were live wait')} for a decision.`,
  publishAll: 'Publish them all as before',
  publishedVersion: (number) => `Version ${number} was published again.`,
  publishedAll: 'The texts are as they were before the restore.',
  publishedSome: (done, all) =>
    `Texts that were published again: ${done} of ${all}. The others still wait for a decision.`,
  keepDraft: 'Keep it unpublished',
  keptDraft: 'The text stays unpublished.',
  withdrawn: 'The text was withdrawn.',

  tooLong: (tooMany) =>
    `This is ${enCount(tooMany, 'one character', 'characters')} too long. Shorten it, or split it into several texts.`,
  badLink: 'The link must start with https:// and have no spaces.',
  badEnd: 'The end must be after the start.',
  halfDate:
    'The date is not complete or does not exist. Enter the day, month, year and time, or clear the field.',

  tryOut: 'Try a question',
  ask: 'Ask',
  answering: 'Looking for the answer in the texts…',
  askedAt: (time) => `Asked on ${time}.`,
  notAnswered: 'The question got no answer. Try again.',

  versions: 'Versions',
  version: (number) => `Version ${number}`,
  compare: (number) => `Changes since version ${number}`,
  same: 'The text is the same.',
  takeVersion: 'Use this version',
  takeAsk: 'What you wrote and did not save will be lost. Use this version?',
  back: 'Back to the text',
  conflict: (number) =>
    `Somebody saved version ${number} in the meantime. Compare before you save.`,
  notPublished: (mine) =>
    `Your text is saved as version ${mine}, but it is not published: a colleague has changed what visitors see in the meantime. Look at how it is now, and publish again if you still want to.`,
  newer: (number, who) => `Version ${number}, saved by ${who}, was loaded.`,
  overwrite: 'Save my version',
  rescue: 'Your text is not saved',
  rescueBody:
    'Your account may no longer write texts. Copy what you wrote before you leave, and send it to a colleague who can save it.',
  rescueCopy: 'Copy the text',
};

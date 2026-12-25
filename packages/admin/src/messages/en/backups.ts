import type { Messages } from '../messages.ts';

export const backups: Messages['backups'] = {
  make: 'Back up now',
  asked: 'The backup is being made. It is ready in a few minutes.',
  making: 'A backup is being made. It is ready in a few minutes.',
  notMade: 'The backup could not be started. Try again.',
  none: 'No backups yet. One is made every night.',

  restore: 'Restore',
  restoreAsk: (when) =>
    `Restore the backup from ${when}? The assistant stays off until you have checked the settings and texts, and your colleagues need a new link to get in.`,
  refused: 'A restore works only on an empty installation, so that it cannot overwrite anything.',
  notRestored: 'The restore could not begin. Try again.',
  started: 'The restore has begun.',
  restoring: (when) => `Restoring the backup from ${when}`,
  progress: (loaded, pieces) =>
    `${loaded} of ${pieces} parts. You can close this page, the restore goes on.`,
  giveUp: 'Stop the restore',
  giveUpAsk:
    'Stop the restore? What it has brought back so far is deleted, and the installation stays empty.',
  gaveUp: 'The restore was stopped.',
  notGivenUp: 'The restore could not be stopped. Try again.',
};

import type { Messages } from '../messages.ts';

export const refused: Messages['refused'] = {
  'not valid': 'Check what you filled in.',
  'sign in': 'You are signed out. Sign in again to continue.',
  'sign in again': 'For this change you must sign in again.',
  wrong: 'The link or the passkey is no longer valid.',
  'not allowed': 'Your account is not allowed to do this.',
  'another address': 'The link is for another e-mail address than the one you are signed in with.',
  'not found': 'It does not exist any more.',
  changed: 'Nothing was changed: a colleague was faster. Look at how it is now, and try again.',
  taken: 'It exists already.',
  restoring: 'A backup is being restored. Until that has ended, nothing can be changed.',
  'too large': 'This is too much text.',
  'too many tries': 'Too many tries. Wait a minute and try again.',
};

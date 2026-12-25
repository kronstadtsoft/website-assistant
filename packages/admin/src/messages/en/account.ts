import type { Messages } from '../messages.ts';

export const signIn: Messages['signIn'] = {
  title: 'Sign in to the panel',
  passkey: 'Sign in with a passkey',
  passkeyHint: 'With the fingerprint, face or code of this device.',
  enter: 'Sign in',
  noAccess:
    'Cannot sign in any more? Ask a colleague who is an administrator or an owner for a new link.',
  noSupport:
    'This browser cannot use passkeys. Open the panel in the newest version of Chrome, Safari, Edge or Firefox.',

  wrongPasskey: 'This passkey is no longer valid here.',
  noPasskey: 'No passkey was used.',

  company: 'No access to the panel',
  companyAs: (email) => `You are signed in to your organisation as ${email}.`,
  companyBody:
    'Your address is not on the list of people who use this panel. Ask a colleague who is an administrator or an owner for a link.',
  companyOut: 'Use another account',
  companyAgain:
    'The session of your organisation account has ended. Sign in again in the tab that opens, then come back here and continue. What you typed stays on the page.',
  companyDone: 'I signed in, continue',
  companyNotYet:
    'You are not signed in to your organisation account yet. Do that in the other tab first.',
};

export const welcome: Messages['welcome'] = {
  opening: 'Opening the link…',
  badLink: 'This link is no longer valid',
  badLinkBody:
    'It has expired, it was already used, or there is a newer one. If you cannot sign in, ask whoever sent it for a new link.',
  toSignIn: 'Sign in to the panel',
  hello: (name) => `Welcome, ${name}`,
  passkeyBody:
    'From now on you sign in with the fingerprint, face or code of your device. There is no password to remember, and a passkey does not work on a fake site.',
  makePasskey: 'Make the passkey',
  alreadyThere:
    'This device already has a passkey for your account. Open the link on the other device.',
  noSupport:
    'This browser cannot make passkeys. Copy the link from the message and open it in Chrome, Safari, Edge or Firefox.',
  atCompany: 'Welcome',
  goOn: 'Continue with the organisation account',
};

export const account: Messages['account'] = {
  role: (role) => `Your role: ${role}`,
  language: 'Language of the panel',
  signOut: 'Sign out',

  passkeys: 'Passkeys',
  onlyOne:
    'You have only one passkey. If you lose this device, you cannot sign in without the help of a colleague. Add your phone or another computer too.',
  added: (when) => `added ${when}`,
  unnamed: 'Passkey without a name',
  removePasskey: 'Remove',
  removePasskeyAsk: (name) => `Remove the passkey “${name}”? You can no longer sign in with it.`,
  inUse: 'in use now',
  removeInUseAsk: (name) =>
    `Remove the passkey “${name}”? You signed in with it, so you are signed out here. To sign in again you need another passkey of yours.`,
  passkeyRemoved: 'The passkey was removed.',

  addDevice: 'Add a device',
  scanTitle: 'Open this on the other device',
  scanBody: (until) =>
    `Scan the code with your phone, or open the link in the other browser. It works until ${until}. Whoever has the link gets into your account, so do not send it to anybody.`,
  qrCode: 'QR code with the link for the other device',
  deviceLink: 'Link for the other device',
  copyLink: 'Copy the link',
  deviceAdded: 'The device was added.',

  again: 'For this change you must sign in again. We bring you back here.',
  againYes: 'Sign in again',
};

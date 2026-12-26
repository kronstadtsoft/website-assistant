import { enCount } from '@website-assistant/core/count';
import { SCRIPT_MINUTES } from '@website-assistant/core/values';
import type { Messages } from '../messages.ts';

export const settings: Messages['settings'] = {
  save: 'Save',
  undo: 'Discard changes',
  saved: 'The settings were saved.',
  savedLive: `The settings were saved. Visitors see them in at most ${SCRIPT_MINUTES} minutes.`,
  notSaved: 'This could not be saved. What you wrote is still on the screen. Try again.',
  clash: (fields) =>
    `A colleague saved something else in the meantime for: ${fields}. Choose what stays.`,
  saveMine: 'Save what I wrote',
  takeTheirs: 'Keep what my colleague wrote',
  fields: {
    name: 'Name of the assistant',
    locale: 'Main language',
    texts: 'Messages',
    origins: 'Addresses of the site, one on each line',
    look: 'Look',
    contacts: 'Contacts',
    privacyUrl: 'Link to the privacy policy',
    writer: 'Writes the answers',
    judge: 'Checks the answers',
    month: 'At most in a month, in USD',
    day: 'At most in a day, in USD',
    warnAt: 'Send an alert when this much of the monthly limit is spent, in percent',
    retentionDays: 'Keep conversations, in days',
  },

  assistant: 'Assistant',
  scope: 'What it helps with, in one sentence',
  suggestions: (most) => `Suggested questions, one on each line, at most ${most}`,
  tooManySuggestions: (most) => `There can be at most ${most} questions.`,
  fallback: 'What it says when it finds no answer',
  greeting: 'Greeting at the start',
  button: 'Text of the button that opens the chat',
  field: 'Text in the field for the question',
  alsoIn: (language) => `Also answers in: ${language}`,

  place: 'On the site',
  originsHelp:
    'The assistant appears only at these addresses. If the site also opens without www, enter both.',
  badOrigin: (line) => `This is not the address of a site: ${line}`,
  tooManyOrigins: (most) => `There can be at most ${enCount(most, 'one address', 'addresses')}.`,
  code: 'Put this code into the pages of the site, before </body>:',
  copyCode: 'Copy the code',
  inPage:
    'The assistant can also be a part of a page, in place of the button in the corner. Put this element where you want it:',

  contactsHelp: 'Visitors get these when the assistant does not know the answer.',
  contact: (number) => `Contact ${number}`,
  contactLabel: 'Text of the button',
  contactWhere: 'Phone, e-mail or page',
  badContact: 'Enter a phone number, an e-mail address or a link with https://.',
  addContact: 'Add a contact',
  removeContact: 'Remove',

  models: 'AI models',
  prices: 'In brackets: the price in USD for a million tokens, read and written.',
  noSuchModel: (id) => `${id} (no longer available)`,
  keyProblems: {
    'no key': (provider) => `The assistant cannot answer: there is no key for ${provider}.`,
    'closed key': (provider) =>
      `The assistant cannot answer: the key for ${provider} can no longer be read. Add it again.`,
  },
  addKey: 'Add the key',

  limits: 'Limits',
  limitsHelp: 'When a limit is reached, the assistant only shows the contacts, at no cost.',
  retentionHelp: 'The number of days counts for conversations that start from now on.',

  others: 'Other actions',
  turnOff: 'Turn the assistant off',
  turnOffAsk: `Turn the assistant off? It stops answering now, and its button disappears from the site in at most ${SCRIPT_MINUTES} minutes.`,
  turnedOff: 'The assistant is off.',
  deleteSite: 'Delete the assistant',
  deleteTitle: (name) => `Delete the assistant ${name}?`,
  deleteBody: `Its settings, texts, pages, conversations and costs are deleted. Nothing brings them back, not even a backup. Its button disappears from the site in at most ${SCRIPT_MINUTES} minutes.`,
  deleteName: (name) => `Write its name: ${name}`,
  deleteYes: 'Delete for good',
  deleted: (name) => `The assistant ${name} was deleted.`,
};

export const newSite: Messages['newSite'] = {
  title: 'New assistant',
  add: 'Create another assistant',
  address: 'Address of the site',
  create: 'Create the assistant',
  created: 'The assistant was created.',
  notCreated: 'The assistant could not be created. Try again.',
  taken: 'Another assistant has or had this name. Choose another one.',
  scope: (name) => `I can answer questions about ${name}.`,
  fallback: 'I could not find this on the site.',
};

export const ai: Messages['ai'] = {
  body: 'An AI model writes the answers. Each provider bills them to your company’s account, and the key is the link to that account.',
  hasKey: (ending) => `Key …${ending}`,
  closed: (ending) => `Key …${ending} can no longer be read`,
  added: (region, author, when) => `${region}, added by ${author}, ${when}`,
  noKey: 'No key',
  add: 'Add the key',
  replace: 'Replace',
  remove: 'Remove',
  removeAsk: (provider) =>
    `Remove the key for ${provider}? Assistants that use a model of ${provider} can no longer answer.`,
  removed: (provider) => `The key for ${provider} was removed.`,

  keyFor: (provider) => `Key for ${provider}`,
  where: {
    anthropic: 'Create it in your company’s account on platform.claude.com, under “API keys”.',
    openai: 'Create it in your company’s account on platform.openai.com, under “API keys”.',
    mistral: 'Create it in your company’s account on console.mistral.ai, under “API keys”.',
  },
  secret: 'Key',
  region: 'Where the texts are processed',
  regions: { world: 'Anywhere in the world', eu: 'European Union' },
  workspace: 'Workspace, only for a key of the whole organisation',
  save: 'Check and save',
  notStored: 'The key could not be saved. Try again.',
  checks: {
    works: 'The key works and was saved.',
    refused: 'The provider does not accept the key. Check that you copied all of it.',
    'needs a workspace':
      'This key belongs to the whole organisation. Enter the workspace to use it in, too.',
    'not checked': 'The key was saved, but the provider did not answer the check.',
  },
};

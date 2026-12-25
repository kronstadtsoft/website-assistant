import { enCount } from '@website-assistant/core/count';
import { KEEP_AUDIT_DAYS, known } from '@website-assistant/core/values';
import type { Messages } from '../messages.ts';

const roles: Messages['people']['roles'] = {
  owner: 'Owner',
  administrator: 'Administrator',
  editor: 'Editor',
  viewer: 'Viewer',
};

export const people: Messages['people'] = {
  name: 'Name',
  email: 'E-mail address',
  role: 'Role',
  roles,
  rolesExplained: {
    owner: 'Can do everything, including backups and managing other owners.',
    administrator: 'Takes care of settings, people, texts and conversations.',
    editor: 'Writes and publishes texts, reads and deletes conversations.',
    viewer: 'Sees the texts and conversations, and changes nothing.',
  },
  access: 'Access',
  active: 'Has access',
  invited: (until) => `Invited until ${until}`,
  expired: 'Invitation has expired',
  me: (name) => `${name} (you)`,
  onlyOwner:
    'You are the only owner. If you can no longer sign in, the panel can be recovered only from the server. Make a colleague that you trust an owner too.',

  invite: 'Invite somebody',
  makeLink: 'Make the invitation link',
  taken: 'Somebody already has this address.',
  notValid: 'Check the name and the e-mail address.',
  notInvited: 'The invitation could not be made. Try again.',

  linkFor: (name) => `Link for ${name}`,
  linkBody: (until) =>
    `Send it yourself, in a way that you trust: whoever opens it first sets up the account. It works until ${until}. We do not show it again after you close this.`,
  done: 'Done',

  roleYes: 'Change role',
  roleChanged: 'The role was changed.',
  notChanged: 'The role could not be changed. Try again.',

  reset: 'Make a new link',
  resetAsk: (name) =>
    `Make a new link for ${name}? Their passkeys stop working, and they are signed out on every device.`,
  remove: 'Remove access',
  removeAsk: (name) => `Remove access for ${name}? They are signed out at once, on every device.`,
  removed: (name) => `${name} no longer has access.`,
  notRemoved: 'The access could not be removed. Try again.',
};

export const history: Messages['history'] = {
  what: 'What they did',
  when: 'When',
  none: 'Nothing yet.',
  kept: `The history is kept for ${enCount(KEEP_AUDIT_DAYS, 'one day', 'days')}.`,
  actions: {
    'site.created': (target) => `created the assistant ${target}`,
    'site.saved': (target, detail) => `saved the settings of ${target}, version ${detail}`,
    'site.on': (target, detail) => `turned on ${target} with the settings of version ${detail}`,
    'site.off': (target) => `turned off ${target}`,
    'site.deleted': (target) => `deleted ${target}`,
    'ai-key.added': (target) => `added the key for ${target}`,
    'ai-key.removed': (target) => `removed the key for ${target}`,
    'text.created': (target) => `wrote a new text: ${target}`,
    'text.saved': (target, detail) => `saved version ${detail}: ${target}`,
    'text.published': (target, detail) => `published version ${detail}: ${target}`,
    'text.withdrawn': (target) => `withdrew: ${target}`,
    'website.saved': (target) => `saved what the assistant reads of ${target}`,
    'website.removed': (target) => `stopped the reading of ${target}`,
    'website.read': (target) => `asked for the website to be read: ${target}`,
    'conversation.deleted': () => 'deleted a conversation',
    'conversations.exported': (target) => `downloaded conversations: ${target}`,
    'backup.requested': () => 'asked for a backup',
    'restore.started': () => 'began to restore a backup',
    'restore.stopped': () => 'stopped the restore',
    'person.invited': (target, detail) => `invited ${target}, role: ${roleName(detail)}`,
    'person.role': (target, detail) => `changed the role of ${target}: ${roleName(detail)}`,
    'person.reset': (target) => `made a new link for ${target}`,
    'person.removed': (target) => `removed access for ${target}`,
    'self.joined': () => 'used their link and signed in',
    'self.signed-in': () => 'signed in',
    'self.device-linked': () => 'made a link for another device of theirs',
    'self.passkey-removed': () => 'removed a passkey',
    'self.alerts': (_target, detail) =>
      detail === 'on' ? 'turned on their own email alerts' : 'turned off their own email alerts',
  },
};

function roleName(role: string): string {
  return (known(roles, role) ?? role).toLowerCase();
}

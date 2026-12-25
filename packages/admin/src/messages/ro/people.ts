import type { AuditAction, Role } from '@website-assistant/core';
import { roCount } from '@website-assistant/core/count';
import { KEEP_AUDIT_DAYS, known } from '@website-assistant/core/values';

const roles: Record<Role, string> = {
  owner: 'Proprietar',
  administrator: 'Administrator',
  editor: 'Editor',
  viewer: 'Cititor',
};

const rolesExplained: Record<Role, string> = {
  owner: 'Poate face orice, inclusiv copii de siguranță și administrarea altor proprietari.',
  administrator: 'Se ocupă de setări, persoane, texte și conversații.',
  editor: 'Scrie și publică texte, citește și șterge conversații.',
  viewer: 'Vede textele și conversațiile, fără să schimbe nimic.',
};

export const people = {
  name: 'Nume',
  email: 'Adresă de e-mail',
  role: 'Rol',
  roles,
  rolesExplained,
  access: 'Acces',
  active: 'Are acces',
  invited: (until: string): string => `Invitație până la ${until}`,
  expired: 'Invitația a expirat',
  me: (name: string): string => `${name} (tu)`,
  onlyOwner:
    'Ești singurul proprietar. Dacă nu mai poți intra, panoul se recuperează numai de pe server. Dă rolul de proprietar și unui coleg de încredere.',

  invite: 'Invită pe cineva',
  makeLink: 'Creează linkul de invitație',
  taken: 'Cineva are deja adresa asta.',
  notValid: 'Verifică numele și adresa de e-mail.',
  notInvited: 'Linkul nu a putut fi creat. Încearcă din nou.',

  linkFor: (name: string): string => `Linkul pentru ${name}`,
  linkBody: (until: string): string =>
    `Trimite-l chiar tu, pe un canal în care ai încredere: cine îl deschide primul își creează contul. Funcționează până la ${until}. După ce închizi, nu mai poate fi văzut.`,
  done: 'Gata',

  roleYes: 'Schimbă rolul',
  roleChanged: 'Rolul a fost schimbat.',
  notChanged: 'Rolul nu a putut fi schimbat. Încearcă din nou.',

  reset: 'Creează un link nou',
  resetAsk: (name: string): string =>
    `Creezi un link nou pentru ${name}? Cheile de acces de acum nu mai funcționează, iar sesiunile se închid pe toate dispozitivele.`,
  remove: 'Scoate accesul',
  removeAsk: (name: string): string =>
    `Scoți accesul pentru ${name}? Sesiunile se închid imediat pe toate dispozitivele.`,
  removed: (name: string): string => `${name} nu mai are acces.`,
  notRemoved: 'Accesul nu a putut fi scos. Încearcă din nou.',
};

export const history = {
  what: 'Ce a făcut',
  when: 'Când',
  none: 'Nimic încă.',
  kept: `Istoricul se păstrează ${roCount(KEEP_AUDIT_DAYS, 'o zi', 'zile')}.`,
  /** What stands after the name of a person. `target` is a name or a title, `detail` a version or a role. */
  actions: {
    'site.created': (target) => `a creat asistentul ${target}`,
    'site.saved': (target, detail) => `a salvat setările pentru ${target}, versiunea ${detail}`,
    'site.on': (target, detail) =>
      `a pornit asistentul ${target} cu setările din versiunea ${detail}`,
    'site.off': (target) => `a oprit asistentul ${target}`,
    'site.deleted': (target) => `a șters asistentul ${target}`,
    'ai-key.added': (target) => `a adăugat cheia pentru ${target}`,
    'ai-key.removed': (target) => `a șters cheia pentru ${target}`,
    'text.created': (target) => `a scris un text nou: ${target}`,
    'text.saved': (target, detail) => `a salvat versiunea ${detail}: ${target}`,
    'text.published': (target, detail) => `a publicat versiunea ${detail}: ${target}`,
    'text.withdrawn': (target) => `a retras: ${target}`,
    'website.saved': (target) => `a salvat ce citește asistentul de pe ${target}`,
    'website.removed': (target) => `a oprit citirea site-ului ${target}`,
    'website.read': (target) => `a cerut citirea site-ului ${target}`,
    'conversation.deleted': () => 'a șters o conversație',
    'conversations.exported': (target) => `a descărcat conversații: ${target}`,
    'backup.requested': () => 'a cerut o copie de siguranță',
    'restore.started': () => 'a pornit restaurarea unei copii de siguranță',
    'restore.stopped': () => 'a oprit restaurarea',
    'person.invited': (target, detail) => `a invitat pe ${target}, rol: ${roleName(detail)}`,
    'person.role': (target, detail) => `a schimbat rolul pentru ${target}: ${roleName(detail)}`,
    'person.reset': (target) => `a creat un link nou pentru ${target}`,
    'person.removed': (target) => `a scos accesul pentru ${target}`,
    'self.joined': () => 'a folosit linkul primit și a intrat în panou',
    'self.signed-in': () => 'a intrat în panou',
    'self.device-linked': () => 'a creat un link pentru alt dispozitiv al său',
    'self.passkey-removed': () => 'și-a șters o cheie de acces',
    'self.alerts': (_target, detail) =>
      detail === 'on' ? 'și-a activat alertele pe e-mail' : 'și-a dezactivat alertele pe e-mail',
  } satisfies Sentences as Sentences,
};

export type Sentences = Record<AuditAction, (target: string, detail: string) => string>;

function roleName(role: string): string {
  return (known(roles, role) ?? role).toLowerCase();
}

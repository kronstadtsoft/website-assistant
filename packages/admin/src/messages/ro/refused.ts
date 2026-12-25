import type { Refusal } from '@website-assistant/api';

/** For these, all there is to say is what could not be done, and that is another sentence on every screen. */
type Unexplained = 'bad request' | 'unavailable';

/** Why the server did not do something. A screen can have a better sentence of its own. */
export const refused = {
  'not valid': 'Verifică ce ai completat.',
  'sign in': 'Nu mai ești conectat. Intră din nou ca să continui.',
  'sign in again': 'Pentru schimbarea asta trebuie să intri din nou în cont.',
  wrong: 'Linkul sau cheia de acces nu mai funcționează.',
  'not allowed': 'Contul tău nu are dreptul să facă asta.',
  'another address': 'Linkul este pentru altă adresă de e-mail decât cea cu care ești conectat.',
  'not found': 'Nu mai există.',
  changed:
    'Nu s-a schimbat nimic: un coleg a fost mai rapid. Uită-te cum este acum și încearcă din nou.',
  taken: 'Există deja.',
  restoring: 'Se restaurează o copie de siguranță. Până se termină, nu se poate schimba nimic.',
  'too large': 'Este prea mult text.',
  'too many tries': 'Prea multe încercări. Așteaptă un minut și încearcă din nou.',
} satisfies Record<Exclude<Refusal, Unexplained>, string>;

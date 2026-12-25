import type { NewMember } from '@website-assistant/core';
import { MAX_MEMBER } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { Field } from '../parts/field.tsx';
import { Form } from '../parts/form.tsx';
import { useDraft } from '../parts/use-draft.ts';
import { explain } from '../server/refusal.ts';
import { InvitationLink } from './invitation-link.tsx';
import { invite } from './people-data.ts';
import { RoleChoice } from './role-choice.tsx';
import { useNewLink } from './use-new-link.ts';

const EMPTY: NewMember = { name: '', email: '', role: 'editor' };

export function Invite({ onClose }: { onClose: () => void }): ReactNode {
  const send = useNewLink(invite);
  const [member, change] = useDraft(() => EMPTY, send.isPending);
  if (send.data) {
    return <InvitationLink name={member.name} invitation={send.data} onClose={onClose} />;
  }
  return (
    <Dialog title={words.people.invite} isBusy={send.isPending} onClose={onClose}>
      <Form
        onSend={() => send.mutate(member)}
        isBusy={send.isPending}
        wrong={
          send.error &&
          explain(send.error, words.people.notInvited, {
            taken: words.people.taken,
            'not valid': words.people.notValid,
          })
        }
      >
        <Field
          label={words.people.name}
          autoComplete="off"
          maxLength={MAX_MEMBER.name}
          value={member.name}
          onChange={(name) => change({ name })}
          startsHere
        />
        <Field
          label={words.people.email}
          type="email"
          autoComplete="off"
          maxLength={MAX_MEMBER.email}
          value={member.email}
          onChange={(email) => change({ email })}
        />
        <RoleChoice value={member.role} onChange={(role) => change({ role })} />
        <div>
          <Button kind="main" isBusy={send.isPending}>
            {words.people.makeLink}
          </Button>
        </div>
      </Form>
    </Dialog>
  );
}

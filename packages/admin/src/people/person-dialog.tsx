import type { Member, Role } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { Button } from '../parts/button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { Form } from '../parts/form.tsx';
import { Wrong } from '../parts/wrong.tsx';
import { InvitationLink } from './invitation-link.tsx';
import { RoleChoice } from './role-choice.tsx';
import { usePersonChanges } from './use-person-changes.ts';

/** What can be done about the access of one colleague. */
export function PersonDialog({
  member,
  onClose,
}: {
  member: Member;
  onClose: () => void;
}): ReactNode {
  const { name } = member;
  // Their choice counts only for the role that they saw. When a colleague changes it, the new one is shown first.
  const [chosen, setChosen] = useState<{ role: Role; access: number } | null>(null);
  const role = chosen?.access === member.access ? chosen.role : member.role;
  const { save, renew, remove, isBusy, wrong } = usePersonChanges(onClose);
  if (renew.data) {
    return <InvitationLink name={name} invitation={renew.data} onClose={onClose} />;
  }
  return (
    <Dialog title={name} isBusy={isBusy} onClose={onClose}>
      <Form
        onSend={() => {
          if (role !== member.role) {
            save.mutate({ member, role });
          }
        }}
        isBusy={isBusy}
        wrong={wrong.role}
      >
        <RoleChoice
          value={role}
          onChange={(next) => {
            if (!isBusy) {
              setChosen({ role: next, access: member.access });
            }
          }}
        />
        <div>
          <Button kind="main" isBusy={isBusy} disabled={role === member.role}>
            {words.people.roleYes}
          </Button>
        </div>
      </Form>
      <section className="part">
        <h3>{words.people.access}</h3>
        <div className="row">
          <NewLink member={member} isBusy={isBusy} onPress={() => renew.mutate(member)} />
          <AskButton
            isBusy={isBusy}
            question={words.people.removeAsk(name)}
            onYes={() => remove.mutate(member)}
          >
            {words.people.remove}
          </AskButton>
        </div>
        <Wrong>{wrong.access}</Wrong>
      </section>
    </Dialog>
  );
}

/** Whoever has already joined loses every way in that they have, so that needs a yes. */
function NewLink({
  member: { name, admitted },
  isBusy,
  onPress,
}: {
  member: Member;
  isBusy: boolean;
  onPress: () => void;
}): ReactNode {
  return admitted ? (
    <AskButton isBusy={isBusy} question={words.people.resetAsk(name)} onYes={onPress}>
      {words.people.reset}
    </AskButton>
  ) : (
    <Button isBusy={isBusy} onPress={onPress}>
      {words.people.reset}
    </Button>
  );
}

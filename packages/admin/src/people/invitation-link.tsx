import { invitationLink } from '@website-assistant/core/values';
import { type ReactNode, useId } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { CopyButton } from '../parts/copy-button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { LinkField } from '../parts/link-field.tsx';
import type { Invitation } from './people-data.ts';

/** The only time that this link is shown: the server keeps only its hash. */
export function InvitationLink({
  name,
  invitation: { token, until },
  onClose,
}: {
  name: string;
  invitation: Invitation;
  onClose: () => void;
}): ReactNode {
  const id = useId();
  const link = invitationLink(location.origin, token);
  return (
    <Dialog title={words.people.linkFor(name)}>
      <p id={id}>{words.people.linkBody(day(until))}</p>
      <LinkField link={link} label={words.people.linkFor(name)} describedBy={id} />
      <div className="row end">
        <CopyButton kind="main" text={link}>
          {words.general.copy}
        </CopyButton>
        <Button onPress={onClose}>{words.people.done}</Button>
      </div>
    </Dialog>
  );
}

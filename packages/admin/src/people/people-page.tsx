import type { Member } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { Only } from '../frame/only.tsx';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { useMay, useMe } from '../server/session.ts';
import { AccessState } from './access-state.tsx';
import { Invite } from './invite.tsx';
import { usePeople } from './people-data.ts';
import { PersonDialog } from './person-dialog.tsx';

/** Who works with the panel, and what each of them may do. */
export function PeoplePage(): ReactNode {
  return (
    <Only right="people">
      <People />
    </Only>
  );
}

function People(): ReactNode {
  const people = usePeople();
  const [isInviting, setIsInviting] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const chosen = people.data?.find(({ id }) => id === open);
  function show(id: string): void {
    setOpen(id);
    // They may have joined since the list was loaded, and then what can be done about their access is something else.
    void people.refetch();
  }
  return (
    <Page
      title={words.general.people}
      actions={
        <Button kind="main" onPress={() => setIsInviting(true)}>
          {words.people.invite}
        </Button>
      }
    >
      <Loaded query={people}>
        {(all) => (
          <>
            <PeopleTable people={all} onOpen={show} />
            <OnlyOwner people={all} />
          </>
        )}
      </Loaded>
      {isInviting && <Invite onClose={() => setIsInviting(false)} />}
      {chosen && <PersonDialog member={chosen} onClose={() => setOpen(null)} />}
    </Page>
  );
}

/** With one owner, one lost phone is enough to lose the installation. */
function OnlyOwner({ people }: { people: Member[] }): ReactNode {
  const { person } = useMe();
  const owners = people.filter(({ role, admitted }) => role === 'owner' && admitted);
  return (
    person.role === 'owner' &&
    owners.length === 1 && <p className="notice">{words.people.onlyOwner}</p>
  );
}

function PeopleTable({
  people,
  onOpen,
}: {
  people: Member[];
  onOpen: (id: string) => void;
}): ReactNode {
  return (
    <table>
      <thead>
        <tr>
          <th>{words.people.name}</th>
          <th>{words.people.role}</th>
          <th>{words.people.access}</th>
        </tr>
      </thead>
      <tbody>
        {people.map((member) => (
          <tr key={member.id}>
            <td>
              <Name member={member} onOpen={onOpen} />
              <span className="excerpt">{member.email}</span>
            </td>
            <td>{words.people.roles[member.role]}</td>
            <td>
              <AccessState member={member} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Nobody changes their own role or access, and only an owner changes another owner. */
function Name({ member, onOpen }: { member: Member; onOpen: (id: string) => void }): ReactNode {
  const { person } = useMe();
  const mayChangeOwners = useMay('owners');
  if (member.id === person.id) {
    return <strong>{words.people.me(member.name)}</strong>;
  }
  if (member.role === 'owner' && !mayChangeOwners) {
    return <strong>{member.name}</strong>;
  }
  return (
    <button type="button" className="link" onClick={() => onOpen(member.id)}>
      {member.name}
    </button>
  );
}

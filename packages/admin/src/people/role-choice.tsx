import type { Role } from '@website-assistant/core';
import { ROLES } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Choice } from '../parts/choice.tsx';
import { useMay } from '../server/session.ts';

/** Only an owner can make another owner. */
export function RoleChoice({
  value,
  onChange,
}: {
  value: Role;
  onChange: (role: Role) => void;
}): ReactNode {
  const mayMakeOwners = useMay('owners');
  const roles = ROLES.filter((role) => role !== 'owner' || mayMakeOwners);
  return (
    <Choice
      label={words.people.role}
      value={value}
      onChange={onChange}
      options={roles.map((role) => ({
        value: role,
        name: words.people.roles[role],
        explained: words.people.rolesExplained[role],
      }))}
    />
  );
}

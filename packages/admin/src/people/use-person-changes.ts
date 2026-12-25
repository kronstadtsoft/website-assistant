import type { Member, Role } from '@website-assistant/core';
import { words } from '../messages/messages.ts';
import { useTalk } from '../parts/talk.ts';
import { explain, isGone } from '../server/refusal.ts';
import { useReload } from '../server/use-reload.ts';
import { type Sending, useSend } from '../server/use-send.ts';
import { changeRole, type Invitation, PEOPLE, remove, reset, type Seen } from './people-data.ts';
import { useNewLink } from './use-new-link.ts';

interface PersonChanges {
  save: Sending<void, { member: Seen; role: Role }>;
  /** Makes a new link, and ends every way in that they have now. */
  renew: Sending<Invitation, Seen>;
  remove: Sending<void, Member>;
  isBusy: boolean;
  /** Why the last one was refused: of the role, and of the access. */
  wrong: { role: string | null; access: string | null };
}

/** `onDone` runs after the changes that leave nothing more to show. */
export function usePersonChanges(onDone: () => void): PersonChanges {
  const { say, failed } = useTalk();
  const reload = useReload(PEOPLE);
  async function finish(message: string): Promise<void> {
    say(message);
    onDone();
    await reload();
  }

  /** A colleague was faster and removed them. Then there is nothing to show about them any more. */
  function onError(error: Error): void {
    if (isGone(error)) {
      failed(error, words.general.notDone);
      onDone();
    }
  }

  const save = useSend({
    mutationFn: changeRole,
    onSuccess: async () => finish(words.people.roleChanged),
    onError,
  });
  const renew = useNewLink(reset, { onError });
  const removal = useSend({
    mutationFn: async ({ id }: Member) => remove(id),
    onSuccess: async (_done, { name }) => finish(words.people.removed(name)),
    onError,
  });
  const isRemovalLast = removal.submittedAt > renew.submittedAt;
  return {
    save,
    renew,
    remove: removal,
    isBusy: save.isPending || renew.isPending || removal.isPending,
    wrong: {
      role: save.error && explain(save.error, words.people.notChanged),
      access: isRemovalLast
        ? removal.error && explain(removal.error, words.people.notRemoved)
        : renew.error && explain(renew.error, words.people.notInvited),
    },
  };
}

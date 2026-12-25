import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { words } from '../messages/messages.ts';
import { useTalk } from '../parts/talk.ts';
import { useSend } from '../server/use-send.ts';
import { removeConversation } from './conversations-data.ts';

/** Deletes a conversation for good, and then leaves its page if somebody is still on it. */
export function useRemoveConversation(
  site: string,
  id: string,
): { isPending: boolean; remove: () => void } {
  const { say, failed } = useTalk();
  const client = useQueryClient();
  const go = useNavigate();
  /** Not while its page is open, because that would ask for it once more. */
  function forget(removed: string): void {
    client.removeQueries({ queryKey: ['conversation', removed], type: 'inactive' });
  }
  const { isPending, mutate } = useSend({
    mutationFn: removeConversation,
    onSuccess: (_done, removed) => {
      say(words.conversations.removed);
      // The lists are loaded again from nothing, so that the question does not show up in them once more.
      client.removeQueries({ queryKey: ['turns', site] });
      forget(removed);
    },
    onError: async (error) => {
      failed(error, words.conversations.notRemoved);
      // The answer may be what got lost, and not the request.
      await client.invalidateQueries({ queryKey: ['turns', site] });
    },
  });
  async function leave(): Promise<void> {
    await go({ to: '/sites/$site/conversations', params: { site }, search: {}, replace: true });
    forget(id);
  }
  return {
    isPending,
    remove: () =>
      mutate(id, {
        onSuccess: () => {
          void leave();
        },
      }),
  };
}

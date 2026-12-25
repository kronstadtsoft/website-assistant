import { useQueryClient } from '@tanstack/react-query';
import { MAX_EXPORT } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { saveFile } from '../parts/save-file.ts';
import { useTalk } from '../parts/talk.ts';
import { useSend } from '../server/use-send.ts';
import { exportTurns, type Wanted } from './conversations-data.ts';
import { nameOfFile, turnsFile } from './turns-file.ts';

/** Puts these questions, or as many as fit, into a file on the computer of whoever presses it. */
export function Download({
  site: here,
  wanted,
  disabled = false,
}: {
  site: string;
  wanted: Wanted;
  disabled?: boolean;
}): ReactNode {
  const { say, failed } = useTalk();
  const client = useQueryClient();
  const { isPending, mutate } = useSend({
    mutationFn: exportTurns,
    onSuccess: async ({ entries, next }, { site }) => {
      if (entries.length === 0) {
        // They were deleted after the list was loaded.
        say(words.conversations.none);
        await client.invalidateQueries({ queryKey: ['turns', site] });
        return;
      }
      const place = `${location.origin}/sites/${site}/conversations`;
      const file = turnsFile(entries, (conversation) => `${place}/${conversation}`);
      saveFile(nameOfFile(site, next !== null), file);
      if (next) {
        // It is not all that was asked for, so this stays until somebody closes it.
        say(words.conversations.tookPart(MAX_EXPORT), 'note');
      }
    },
    onError: (error) => {
      failed(error, words.conversations.notDownloaded);
    },
  });
  return (
    <Button disabled={disabled} isBusy={isPending} onPress={() => mutate({ site: here, wanted })}>
      {words.conversations.download}
    </Button>
  );
}

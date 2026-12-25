import type { TextState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { useTalk } from '../parts/talk.ts';
import { useSend } from '../server/use-send.ts';
import { showAgain, useMemory } from './texts-data.ts';
import type { EditorState } from './use-editor.ts';

/** Nothing is public after a restore, because a text may have been withdrawn after the backup. Here somebody decides. */
export function Restored({
  text,
  editor: { isBusy, show: decide },
}: {
  text: TextState;
  editor: Pick<EditorState, 'isBusy' | 'show'>;
}): ReactNode {
  const { before } = text;
  return (
    before !== null && (
      <div className="notice">
        <p>{words.texts.restored(before)}</p>
        <Button isBusy={isBusy} onPress={() => decide(text, before)}>
          {words.texts.publishAgain(before)}
        </Button>
        <Button isBusy={isBusy} onPress={() => decide(text, null)}>
          {words.texts.keepDraft}
        </Button>
      </div>
    )
  );
}

/** The same decision for a whole site at once. */
export function AllRestored({ site, texts }: { site: string; texts: TextState[] }): ReactNode {
  const { say, failed } = useTalk();
  const { reload } = useMemory();
  const waiting = texts.filter(({ before }) => before !== null);
  const publish = useSend({
    mutationFn: showAgain,
    onSuccess: async ({ done, failure }, tried) => {
      if (failure === null) {
        say(words.texts.publishedAll);
      } else if (done === 0) {
        failed(failure, words.general.notDone);
      } else {
        say(words.texts.publishedSome(done, tried.length), 'bad');
      }
      await reload(
        site,
        tried.map(({ id }) => id),
      );
    },
  });
  return (
    waiting.length > 0 && (
      <div className="notice">
        <p>{words.texts.allRestored(waiting.length)}</p>
        <div>
          <Button isBusy={publish.isPending} onPress={() => publish.mutate(waiting)}>
            {words.texts.publishAll}
          </Button>
        </div>
      </div>
    )
  );
}

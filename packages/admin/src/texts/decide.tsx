import type { Draft, TextState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { Button } from '../parts/button.tsx';
import { type Question, useTalk } from '../parts/talk.ts';
import { isComplete, shownIfPublished, shownOf } from './draft-values.ts';
import { TryOut } from './try-out.tsx';
import type { EditorProps, EditorState } from './use-editor.ts';
import type { HalfDate } from './use-half-date.ts';

/** What can be done with the text on the screen. */
export function Decide({
  site,
  id,
  text,
  editor,
  dates,
}: Pick<EditorProps, 'site' | 'id' | 'text'> & {
  editor: EditorState;
  dates: HalfDate;
}): ReactNode {
  const { editing, isDirty, isBusy, save } = editor;
  const { ask } = useTalk();
  const isPublished = text !== null && text.published === editing.known.number;
  const isWritten = isComplete(editing.draft);
  const isReady = isWritten && editing.clash === null;

  function saveDraft(): void {
    if (!dates.stopsHere()) {
      save({ isPublic: false, over: null });
    }
  }
  async function publish(): Promise<void> {
    if (dates.stopsHere()) {
      return;
    }
    const warning = warningBefore(text, editing.draft);
    if (warning === null || (await ask(warning))) {
      save({ isPublic: true, over: null });
    }
  }
  return (
    <div className="stack">
      <Button
        kind="main"
        disabled={!isReady || (isPublished && !isDirty)}
        isBusy={isBusy}
        onPress={() => {
          void publish();
        }}
      >
        {words.texts.publish}
      </Button>
      <Button disabled={!isReady || !isDirty} isBusy={isBusy} onPress={saveDraft}>
        {words.texts.saveDraft}
      </Button>
      <TryOut site={site} instead={{ id, draft: editing.draft }} disabled={!isWritten} />
      {text && <TakeBack text={text} editor={editor} />}
    </div>
  );
}

function TakeBack({
  text,
  editor: { isBusy, show },
}: {
  text: TextState;
  editor: EditorState;
}): ReactNode {
  return (
    text.published !== null && (
      <AskButton
        kind="quiet"
        isBusy={isBusy}
        question={words.texts.withdrawAsk}
        onYes={() => show(text, null)}
      >
        {words.texts.withdraw}
      </AskButton>
    )
  );
}

/** Publishing replaces the live version at once, also when the new one is only for later or already over. */
function warningBefore(text: TextState | null, draft: Draft): Question | null {
  const now = Date.now();
  const next = shownIfPublished(draft, now);
  if (text === null || shownOf(text, now) !== 'live' || next === 'live') {
    return null;
  }
  return {
    text:
      next === 'scheduled' ? words.texts.gapAsk(day(draft.startsAt ?? 0)) : words.texts.endedAsk,
    yes: words.texts.publishAnyway,
  };
}

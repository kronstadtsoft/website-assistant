import { useNavigate } from '@tanstack/react-router';
import type { Draft, Revision, TextState } from '@website-assistant/core';
import { type Dispatch, useEffect, useReducer } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { useTalk } from '../parts/talk.ts';
import { useLeaveGuard } from '../parts/use-leave-guard.ts';
import { isRefusedAs, isSignedOut } from '../server/refusal.ts';
import { type Sending, useSend } from '../server/use-send.ts';
import { shownIfPublished } from './draft-values.ts';
import { after, type Editing, givesWayTo, hasChanges, type Step, startOf } from './editing.ts';
import { type Stored, show, store, useMemory, type Work } from './texts-data.ts';

export interface EditorProps {
  site: string;
  id: string;
  /** Null until the text is saved for the first time. */
  text: TextState | null;
  /** The newest first. */
  revisions: Revision[];
}

export interface EditorState {
  editing: Editing;
  isDirty: boolean;
  /** Something is on its way to the server. Typing goes on. */
  isBusy: boolean;
  take: Dispatch<Step>;
  /** Saves what is on the screen, and publishes it if asked. */
  save: (how: Pick<Work, 'isPublic' | 'over'>) => void;
  /** Visitors get this version, or none. `text` is as this person has seen it. */
  show: (text: TextState, revision: number | null) => void;
}

/** `onReplaced` is called when another version takes the place of what is on the screen. */
export function useEditor(props: EditorProps, onReplaced: () => void): EditorState {
  const { site, id, text, revisions } = props;
  const [editing, take] = useReducer(after, revisions[0], startOf);
  const isDirty = hasChanges(editing);
  const { isSaving, save } = useSave(props, take);
  const showing = useShow(site);
  const isBusy = isSaving || showing.isPending;
  useLeaveGuard(isDirty);
  useNewerVersions({ newest: revisions[0], editing, take, isBusy, onReplaced });
  return {
    editing,
    isDirty,
    isBusy,
    take(step) {
      take(step);
      if (step.kind === 'took') {
        onReplaced();
      }
    },
    save: (how) => save({ site, id, text, known: editing.known, sent: editing.draft, ...how }),
    show: (seen, revision) => showing.mutate({ text: seen, revision }),
  };
}

function useSave(
  { site, id }: EditorProps,
  take: Dispatch<Step>,
): { isSaving: boolean; save: (work: Work) => void } {
  const { say, failed } = useTalk();
  const memory = useMemory();
  const go = useNavigate();
  /** The server knows this text now, so the page can ask for it. */
  async function leaveNew(): Promise<void> {
    await go({
      to: '/sites/$site/texts/$id',
      params: { site, id },
      replace: true,
      ignoreBlocker: true,
    });
  }
  const { isPending, mutate } = useSend({
    /** Null when it arrived the first time, although the answer did not. What is there now is then compared with the screen. */
    mutationFn: async (work: Work): Promise<Stored | null> => {
      try {
        return await store(work);
      } catch (error) {
        if (work.text !== null || !isRefusedAs('taken', error)) {
          throw error;
        }
        await memory.load(work.id);
        return null;
      }
    },
    onSuccess: async (stored, work) => {
      if (stored === null) {
        return;
      }
      const { number, first, failure } = stored;
      take({ kind: 'saved', number, sent: work.sent });
      if (first) {
        memory.keep(first);
      }
      if (failure === null) {
        say(work.isPublic ? publishedMessage(work.sent) : words.texts.saved);
      } else if (isSignedOut(failure)) {
        // It is read after the sign-in. Otherwise nobody would know that visitors do not get the text.
        say(words.texts.savedOnly, 'bad');
      } else {
        failed(failure, words.texts.savedOnly, { changed: words.texts.notPublished(number) });
      }
      await memory.reload(site, [id]);
    },
    onError: (error) => failed(error, words.texts.notSaved),
  });
  return {
    isSaving: isPending,
    save: (work) =>
      // Not for an editor that somebody has left by then: they may be writing another text already.
      mutate(work, {
        onSuccess: () => {
          if (work.text === null) {
            void leaveNew();
          }
        },
      }),
  };
}

function publishedMessage(draft: Draft): string {
  switch (shownIfPublished(draft, Date.now())) {
    case 'scheduled': {
      return words.texts.publishedFrom(day(draft.startsAt ?? 0));
    }
    case 'ended': {
      return words.texts.publishedEnded;
    }
    case 'draft':
    case 'live': {
      return words.texts.published;
    }
  }
}

function useShow(site: string): Sending<void, { text: TextState; revision: number | null }> {
  const { say, failed } = useTalk();
  const { reload } = useMemory();
  return useSend({
    mutationFn: async ({ text, revision }) => show(text, revision),
    onSuccess: async (_done, { text, revision }) => {
      say(messageAfter(text, revision));
      await reload(site, [text.id]);
    },
    onError: (error) => failed(error, words.general.notDone),
  });
}

function messageAfter({ published }: TextState, revision: number | null): string {
  if (revision !== null) {
    return words.texts.publishedVersion(revision);
  }
  return published === null ? words.texts.keptDraft : words.texts.withdrawn;
}

/** Takes in what a colleague saved, as soon as it is loaded. */
function useNewerVersions({
  newest,
  editing,
  take,
  isBusy,
  onReplaced,
}: Pick<EditorState, 'editing' | 'take' | 'isBusy'> & {
  newest: Revision | undefined;
  onReplaced: () => void;
}): void {
  const { say } = useTalk();
  useEffect(() => {
    if (isBusy || !newest || newest.number <= editing.known.number) {
      return;
    }
    if (givesWayTo(editing, newest)) {
      say(words.texts.newer(newest.number, newest.author));
      onReplaced();
    }
    take({ kind: 'arrived', revision: newest });
  }, [newest, editing, isBusy, take, say, onReplaced]);
}

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { words } from '../messages/messages.ts';
import { explain, isSignedOut } from '../server/refusal.ts';
import { Button } from './button.tsx';
import { Dialog } from './dialog.tsx';
import { Message } from './message.tsx';
import { type Question, type Said, SaidContext, type Talk, TalkContext } from './talk.ts';

const GOOD_STAYS = 5000;
/** When a dialog closes together with a message, the page behind it can be heard again only a moment later. */
const SOON = 100;

/** Short messages after an action, and questions before one that takes something away. */
export function Talking({ children }: { children: ReactNode }): ReactNode {
  const { asked, ask } = useQuestion();
  const { said, say, close } = useMessage();
  const talk = useMemo<Talk>(
    () => ({
      ask,
      say,
      failed(error, otherwise, own) {
        // Whoever is signed out sees the sign-in, which says it better.
        if (!isSignedOut(error)) {
          say(explain(error, otherwise, own), 'bad');
        }
      },
    }),
    [ask, say],
  );
  const message = useMemo(() => ({ said, onClose: close }), [said, close]);
  return (
    <TalkContext value={talk}>
      <SaidContext value={message}>
        {children}
        <Message />
        {asked && <Ask key={asked.at} asked={asked} />}
      </SaidContext>
    </TalkContext>
  );
}

function useMessage(): { said: Said | null; say: Talk['say']; close: () => void } {
  const [said, setSaid] = useState<Said | null>(null);
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(soon.current), []);
  useEffect(() => {
    if (said?.tone !== 'good') {
      return;
    }
    const timer = setTimeout(() => setSaid(null), GOOD_STAYS);
    return () => clearTimeout(timer);
  }, [said]);
  const act = useMemo(
    () => ({
      say: ((text, tone = 'good') => {
        clearTimeout(soon.current);
        soon.current = setTimeout(() => {
          setSaid((before) => ({ at: (before?.at ?? 0) + 1, text, tone }));
        }, SOON);
      }) satisfies Talk['say'],
      close() {
        clearTimeout(soon.current);
        setSaid(null);
      },
    }),
    [],
  );
  return { said, ...act };
}

/** The question that is on the screen. */
interface Asked {
  /** Tells two questions with the same text apart. */
  at: number;
  question: Question;
  /** Only the first answer counts. */
  answer: (yes: boolean) => void;
}

function useQuestion(): { asked: Asked | null; ask: Talk['ask'] } {
  const [asked, setAsked] = useState<Asked | null>(null);
  const open = useRef<Asked | null>(null);
  const count = useRef(0);
  const act = useMemo(
    () => ({
      ask: (async (question) =>
        new Promise((resolve) => {
          open.current?.answer(false);
          count.current += 1;
          const mine: Asked = {
            at: count.current,
            question,
            answer(yes) {
              if (open.current === mine) {
                open.current = null;
                setAsked(null);
                resolve(yes);
              }
            },
          };
          open.current = mine;
          setAsked(mine);
        })) satisfies Talk['ask'],
    }),
    [],
  );
  return { asked, ...act };
}

function Ask({ asked: { question, answer } }: { asked: Asked }): ReactNode {
  return (
    <Dialog title={question.text} isQuestion onClose={() => answer(false)}>
      <div className="row end">
        {/* The first button gets the focus, so Enter alone never takes anything away. */}
        <Button onPress={() => answer(false)}>{words.general.cancel}</Button>
        <Button kind={question.danger === true ? 'danger' : 'main'} onPress={() => answer(true)}>
          {question.yes}
        </Button>
      </div>
    </Dialog>
  );
}

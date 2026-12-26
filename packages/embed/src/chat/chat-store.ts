// The state of the chat, and what of it survives when the page is loaded again.
import type { Locale, PublicSite, TurnView } from '@website-assistant/core';
import { isText, oneOf, shape } from '../checks.ts';
import type { Connection, History, Which } from '../connection/connection.ts';
import { PROBLEMS, type Problem } from '../connection/problem.ts';
import type { TabStorage } from '../storage.ts';

/** One question and what came of it. While it is being answered, it has neither an answer nor a problem. */
export interface ChatTurn {
  id: string;
  question: string;
  answer: TurnView | null;
  problem: Problem | null;
}

interface Data {
  locale: Locale;
  turns: ChatTurn[];
  /** What is written in the field and not sent. */
  draft: string;
  /** What a screen reader says, because it does not see that something changed. */
  spoken: string;
  /** The question whose answer arrived while the visitor was reading somewhere else. */
  below: string | null;
  /** The question that something came to last, after the page was shown. */
  arrived: string | null;
  isMenuOpen: boolean;
  /** Whether the chat asks if it should really delete the conversation. */
  isRemovalOpen: boolean;
  /** Whether the conversation is being deleted on the server. */
  isRemoving: boolean;
  /** What could not be deleted at the last try. */
  notRemoved: Which | null;
}

/** Everything that the page shows. */
export interface ChatState extends Data {
  /** Whether a question is being answered or the conversation deleted. Nothing else can begin until then. */
  isBusy: boolean;
  /** Whether there is something to delete, here or on the server. */
  canRemove: Record<Which, boolean>;
}

export interface ChatStore {
  state: () => ChatState;
  change: (part: Partial<Data>) => void;
  /** There is one listener, the page. It draws the state now, and again after every change. */
  listen: (listener: (state: ChatState) => void) => void;
}

export interface ChatStoreDeps {
  site: Pick<PublicSite, 'id'>;
  locale: Locale;
  history: History;
  connection: Pick<Connection, 'has'>;
  storage: TabStorage;
}

const isUnanswered = shape({ id: isText, question: isText, problem: oneOf([...PROBLEMS, null]) });

export function createChatStore(deps: ChatStoreDeps): ChatStore {
  const { site, locale, history, connection, storage } = deps;
  const draftKey = `draft:${site.id}`;
  const unansweredKey = `open:${site.id}`;
  let draw: ((state: ChatState) => void) | null = null;
  let state = kept({
    locale,
    turns: [...history.turns.map((answer) => answeredTurn(answer)), ...unanswered()],
    draft: storage.text(draftKey) ?? '',
    spoken: '',
    below: null,
    arrived: null,
    isMenuOpen: false,
    isRemovalOpen: false,
    isRemoving: false,
    notRemoved: null,
  });

  /** The answer can have arrived on the server after the page was left. */
  function unanswered(): ChatTurn[] {
    const answered = new Set(history.turns.map(({ id }) => id));
    const onItsWay = history.isOver ? 'deleted' : null;
    return storage
      .list(unansweredKey, isUnanswered)
      .filter(({ id }) => !answered.has(id))
      .map(({ id, question, problem }) => ({
        id,
        question,
        answer: null,
        problem: problem ?? onItsWay,
      }));
  }

  function kept(data: Data): ChatState {
    const { turns, draft, isRemoving } = data;
    storage.keepText(draftKey, draft);
    storage.keepList(
      unansweredKey,
      turns.filter(({ answer }) => !answer),
    );
    return {
      ...data,
      isBusy: isRemoving || turns.some((turn) => isBeingAnswered(turn)),
      canRemove: {
        current: turns.length > 0 || connection.has('current'),
        previous: connection.has('previous'),
      },
    };
  }

  return {
    state: () => state,
    change(part) {
      state = kept({ ...state, ...part });
      draw?.(state);
    },
    listen(listener) {
      draw = listener;
      draw(state);
    },
  };
}

export function isBeingAnswered({ answer, problem }: ChatTurn): boolean {
  return !answer && problem === null;
}

/** The question is as the server keeps it, for example without a phone number. */
export function answeredTurn(answer: TurnView): ChatTurn {
  return { id: answer.id, question: answer.question, answer, problem: null };
}

import type { ChatRefusal, Outcome } from '../shared/values.ts';
import type { SourceLink, Turn } from './turn.ts';

/** A turn as the visitor sees it. */
export interface TurnView {
  id: string;
  question: string;
  outcome: Outcome;
  text: string | null;
  sources: SourceLink[];
  helpful: boolean | null;
}
export type Asked = { ok: true; turn: TurnView } | { ok: false; why: ChatRefusal };

export function viewOf(
  turn: Pick<Turn, 'id' | 'question' | 'outcome' | 'answer' | 'sources' | 'helpful'>,
): TurnView {
  const { id, question, outcome, answer, sources, helpful } = turn;
  return { id, question, outcome: outcome ?? 'failed', text: answer, sources, helpful };
}

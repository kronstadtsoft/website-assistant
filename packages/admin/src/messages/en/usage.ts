import { enCount } from '@website-assistant/core/count';
import type { Messages } from '../messages.ts';

export const usage: Messages['usage'] = {
  earlier: 'Previous month',
  later: 'Next month',

  questions: 'Questions',
  rest: 'The rest',
  failed: 'Errors',
  spent: 'Spent',
  of: (cap) => `of ${cap}`,

  onDay: ({ questions, unanswered, failed }) =>
    [
      enCount(questions, 'one question', 'questions'),
      ...(unanswered > 0 ? [`${unanswered} not answered`] : []),
      ...(failed > 0 ? [enCount(failed, 'one error', 'errors')] : []),
    ].join(', '),
  byDay: 'By day',
  day: 'Day',
  cost: 'Cost',
  byModel: 'By AI model',
  model: 'Model',
  tokensIn: 'Tokens read',
  tokensOut: 'Tokens written',
};

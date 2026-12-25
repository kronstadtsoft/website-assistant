import { roCount } from '@website-assistant/core/count';

interface OnDay {
  questions: number;
  unanswered: number;
  failed: number;
}

export const usage = {
  earlier: 'Luna anterioară',
  later: 'Luna următoare',

  questions: 'Întrebări',
  rest: 'Restul',
  failed: 'Erori',
  spent: 'Cheltuit',
  of: (cap: string): string => `din ${cap}`,

  onDay: ({ questions, unanswered, failed }: OnDay): string =>
    [
      roCount(questions, 'o întrebare', 'întrebări'),
      ...(unanswered > 0 ? [`${unanswered} fără răspuns`] : []),
      ...(failed > 0 ? [roCount(failed, 'o eroare', 'erori')] : []),
    ].join(', '),
  byDay: 'Pe zile',
  day: 'Ziua',
  cost: 'Cost',
  byModel: 'Pe modele AI',
  model: 'Model',
  tokensIn: 'Tokeni citiți',
  tokensOut: 'Tokeni scriși',
};

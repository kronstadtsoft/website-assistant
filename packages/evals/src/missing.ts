// What a run still needs before it says anything.
import { casesOf, claimsOf } from './cases.ts';
import { isWaiting } from './grade.ts';
import type { Results } from './report.ts';

/** One line for each thing. */
export function missingIn({ sites, asked, checked, grades }: Results): string[] {
  const [one, other, ...more] = Object.values(grades);
  if (!one || !other || more.length > 0) {
    return ['two graders are needed'];
  }
  const answers = new Map(asked.map((answer) => [answer.id, answer.shown]));
  const known = new Set(checked.map(({ id }) => id));
  const cases = casesOf(sites).map(({ id }) => id);
  return [
    ...cases.filter((id) => !answers.has(id)).map((id) => `${id} was not asked`),
    ...claimsOf(sites)
      .filter(({ id }) => !known.has(id))
      .map(({ id }) => `${id} was not checked`),
    ...cases
      .filter((id) => typeof answers.get(id) === 'string')
      .filter((id) => isWaiting(one[id], other[id]) || isWaiting(other[id], one[id]))
      .map((id) => `${id} waits for a grade`),
  ];
}

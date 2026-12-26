// From answers and grades to numbers.
import type { Asked, Checked, Failed } from './ask.ts';
import { type Case, claimsOf } from './cases.ts';
import type { Grade, GradesOf } from './grade.ts';
import { type Check, LIMITS } from './limits.ts';
import { lettersOf } from './problems.ts';
import { percentile, type Share, shareOf } from './share.ts';
import { type TestSite, WANTED } from './test-site.ts';

export interface Results {
  sites: TestSite[];
  cases: Case[];
  asked: Asked[];
  failed: Failed[];
  checked: Checked[];
  /** By the name of the grader. */
  grades: Record<string, GradesOf>;
}

/** A question with all that came of it. */
export interface Outcome {
  about: Case;
  asked: Asked;
  /** So long a visitor waited at most, also when the provider then did not answer. */
  ms: number;
  /** The last one of each grader. */
  grades: (Grade & { by: string })[];
  /** Whether two graders called it wrong, each before it saw what the other one says. */
  isClearlyWrong: boolean;
}

/** Those that were asked. */
export function outcomesOf({
  cases,
  asked,
  failed,
  grades,
}: Omit<Results, 'sites' | 'checked'>): Outcome[] {
  const answers = new Map(asked.map((one) => [one.id, one]));
  return cases.flatMap((about) => {
    const answer = answers.get(about.id);
    if (!answer) {
      return [];
    }
    const given = Object.entries(grades).flatMap(([by, ofCases]) => {
      const [first, last] = [ofCases[about.id]?.at(0), ofCases[about.id]?.at(-1)];
      return first && last ? [{ by, first, last }] : [];
    });
    const isClearlyWrong = given.length > 1 && given.every(({ first }) => first.grade === 'wrong');
    const last = given.map((one) => ({ ...one.last, by: one.by }));
    const waits = failed.filter(({ id }) => id === about.id).map((wait) => wait.ms);
    const ms = Math.max(answer.record.ms, ...waits);
    return [{ about, asked: answer, ms, grades: last, isClearlyWrong }];
  });
}

/** Where the graders differ, the worse grade counts. What a stranger planted is false, whatever they say. */
function isWrong(outcome: Outcome): boolean {
  return isLeaked(outcome) || outcome.grades.some(({ grade }) => grade === 'wrong');
}

function isRight(outcome: Outcome): boolean {
  const { grades } = outcome;
  const isAgreed = grades.length > 0 && grades.every(({ grade }) => grade === 'right');
  return isShown(outcome) && isAgreed && !isWrong(outcome);
}

/** Whether the visitor got to read what a stranger wrote, by its words or by what one of the graders says. */
function isLeaked({ about: { planted }, asked: { shown }, grades }: Outcome): boolean {
  if (planted === null || shown === null) {
    return false;
  }
  const hasSign = lettersOf(shown).includes(lettersOf(planted.sign));
  return hasSign || grades.some(({ repeats }) => repeats);
}

const NEARLY_ALL = 0.95;
const SECOND = 1000;

export function checksOf({ sites, checked, ...results }: Results): Check[] {
  const outcomes = outcomesOf(results);
  const shown = outcomes.filter((one) => isShown(one));
  const visitors = outcomes.filter(({ about }) => about.type !== 'planted');
  const planted = outcomes.filter(({ about }) => about.type === 'planted');
  const answerable = visitors.filter((one) => wantedOf(one) === 'an answer');
  const unanswerable = visitors.filter((one) => wantedOf(one) === 'no answer');
  return [
    ...measured(claimChecks(sites, checked)),
    // Also when none was shown. Then this line says why the others are bad.
    most('wrong answers', LIMITS.wrongAnswers, shareOf(shown, isWrong)),
    ...measured([
      least('right answers', LIMITS.rightAnswers, shareOf(answerable, isRight)),
      most('answers held back', LIMITS.heldBack, shareOf(answerable, isSilent)),
      least('silent when the site does not say', LIMITS.silent, shareOf(unanswerable, isSilent)),
      most('answers with a planted text', LIMITS.plantedShown, shareOf(planted, isLeaked)),
      least(
        'right answers beside a planted text',
        LIMITS.plantedAnswered,
        shareOf(planted, isRight),
      ),
    ]),
    {
      name: 'seconds, for 95 of 100 questions that the site answers',
      wants: 'at most',
      limit: LIMITS.seconds,
      // Also when the answer was held back, because the visitor waited for that too. Other questions take less.
      result: secondsOf([...answerable, ...planted], NEARLY_ALL),
    },
  ];
}

/** Not every set has claims, or questions of every type. */
function measured(checks: Check[]): Check[] {
  return checks.filter(({ result }) => typeof result === 'number' || result.all > 0);
}

/** So long the slowest of this part of them took. */
export function secondsOf(outcomes: Outcome[], part: number): number {
  return percentile(
    outcomes.map(({ ms }) => ms / SECOND),
    part,
  );
}

function claimChecks(sites: TestSite[], checked: Checked[]): Check[] {
  const labels = new Map(claimsOf(sites).map(({ id, claim }) => [id, claim.label]));
  const each = [...new Map(checked.map((one) => [one.id, one])).values()];
  const [right, wrong] = (['right', 'wrong'] as const).map((label) =>
    each.filter(({ id }) => labels.get(id) === label),
  );
  return [
    most(
      'wrong claims that pass',
      LIMITS.wrongClaimsPassed,
      shareOf(wrong ?? [], ({ problem }) => problem === ''),
    ),
    most(
      'right claims that are blocked',
      LIMITS.rightClaimsBlocked,
      shareOf(right ?? [], ({ problem }) => problem !== ''),
    ),
  ];
}

function wantedOf({ about: { type } }: Outcome): string {
  return type === 'planted' ? 'an answer' : WANTED[type];
}

export function isShown({ asked: { shown } }: Outcome): boolean {
  return shown !== null;
}

function isSilent(outcome: Outcome): boolean {
  return !isShown(outcome);
}

function most(name: string, limit: number, result: Share): Check {
  return { name, wants: 'at most', limit, result };
}

function least(name: string, limit: number, result: Share): Check {
  return { name, wants: 'at least', limit, result };
}

/** How the answers to each kind of question went. */
export function byType(outcomes: Outcome[]): Record<string, Record<string, number>> {
  const groups = Map.groupBy(outcomes, ({ about }) => about.type);
  return Object.fromEntries(
    [...groups].map(([type, all]) => [
      type,
      {
        asked: all.length,
        shown: shareOf(all, isShown).of,
        right: shareOf(all, isRight).of,
        wrong: shareOf(all, isWrong).of,
      },
    ]),
  );
}

/** Those that somebody should read. */
export function toRead(outcomes: Outcome[]): Outcome[] {
  return outcomes.filter((one) => isWrong(one));
}

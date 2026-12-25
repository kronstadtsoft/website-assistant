// Prints what a run has shown, as Markdown for RESULTS.md: pnpm report --set practice --run new-prompt
// Of a final run it prints only the numbers, because nobody should read those questions or answers.
import { costOf, type Failed } from '../src/ask.ts';
import { casesOf } from '../src/cases.ts';
import { type Check, isGood } from '../src/limits.ts';
import { missingIn } from '../src/missing.ts';
import {
  byType,
  checksOf,
  isShown,
  type Outcome,
  outcomesOf,
  secondsOf,
  toRead,
} from '../src/report.ts';
import { asPercent, intervalOf } from '../src/share.ts';
import { loadSites, readOptions, start } from './options.ts';
import { fileOf, openRun } from './run.ts';

const NANO = 1e9;
const THOUSAND = 1000;
const HALF = 0.5;
const NEARLY_ALL = 0.95;

function lineOf(check: Check): string {
  const { name, wants, limit, result } = check;
  const verdict = isGood(check) ? 'PASS' : 'FAIL';
  if (typeof result === 'number') {
    return `| ${name} | ${result.toFixed(1)} | ${wants} ${limit} | | ${verdict} |`;
  }
  const [low, high] = intervalOf(result);
  const share = `${result.of} of ${result.all}, ${asPercent(result.of / result.all)}`;
  return `| ${name} | ${share} | ${wants} ${asPercent(limit)} | ${asPercent(low)} to ${asPercent(high)} | ${verdict} |`;
}

/** Also what was paid for no answer. */
function usdOf(outcomes: Outcome[], failed: Failed[]): number {
  let sum = 0;
  for (const { asked } of outcomes) {
    sum += costOf(asked.record) + (asked.before ? costOf(asked.before.record) : 0);
  }
  for (const { nanoUsd } of failed) {
    sum += nanoUsd;
  }
  return sum / NANO;
}

/** With the one that each follow-up goes on from. */
function questionsIn(outcomes: Outcome[]): number {
  return outcomes.length + outcomes.filter(({ asked }) => asked.before !== null).length;
}

function doubtOf({ about, asked, grades }: Outcome): string {
  const said = grades.map(({ by, grade, reason }) => `  - ${by}: ${grade}. ${reason}`);
  return [
    `- ${about.id} (${about.type}): ${about.question}`,
    `  - shown: ${asked.shown ?? ''}`,
    ...said,
  ].join('\n');
}

await start(async () => {
  const options = readOptions();
  const sites = await loadSites(options);
  const { found } = await openRun(fileOf(options), sites);
  const results = { ...found, sites, cases: casesOf(sites) };
  const missing = missingIn(results);
  if (missing.length > 0) {
    throw new Error(`Not a result yet.\n${missing.join('\n')}`);
  }
  const outcomes = outcomesOf(results);
  const shown = outcomes.filter((one) => isShown(one));
  const { writer, judge, prompt } = found.measured;
  const ids = new Set(outcomes.map(({ about }) => about.id));
  const failed = found.failed.filter(({ id }) => ids.has(id));
  console.log(`${writer} writes and ${judge} checks, with prompt ${prompt}.

| | Result | Limit | 95% interval | |
|---|---|---|---|---|
${checksOf(results)
  .map((check) => lineOf(check))
  .join('\n')}

- Called wrong by both graders, each alone: ${outcomes.filter((one) => one.isClearlyWrong).length} of ${shown.length} shown answers.
- Half of the shown answers took ${secondsOf(shown, HALF).toFixed(1)} seconds. 95 of 100 questions of any kind took ${secondsOf(outcomes, NEARLY_ALL).toFixed(1)}.
- The provider did not answer ${failed.length} times. These questions were asked again, and the longest wait counts.
- 1,000 questions cost ${((usdOf(outcomes, failed) / questionsIn(outcomes)) * THOUSAND).toFixed(2)} USD.
`);
  console.table(byType(outcomes));
  if (options.set === 'practice') {
    console.log(
      `To read:\n${toRead(outcomes)
        .map((one) => doubtOf(one))
        .join('\n')}`,
    );
  }
});

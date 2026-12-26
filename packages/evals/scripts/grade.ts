// Lets two other models grade the answers of a run. Both see every answer, and look again where they differ:
//   pnpm grade --set practice --run new-prompt --grader one='codex exec -' --grader two='agy -p "$(cat)"'
import { allDone } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import type { Asked } from '../src/ask.ts';
import { type Case, casesOf } from '../src/cases.ts';
import { each } from '../src/each.ts';
import { type Exam, type GradesOf, grade, isWaiting } from '../src/grade.ts';
import { loadSites, readOptions, start } from './options.ts';
import { graderFrom } from './program.ts';
import { fileOf, openRun, type Run } from './run.ts';

/** So many answers a grader reads together. */
const BATCH = 14;
/** For each grader. */
const AT_ONCE = 4;

interface Grading {
  name: string;
  command: string;
  own: GradesOf;
  others: GradesOf;
}

/** What this grader still has to look at: first every answer once, then those that the other one sees differently. */
function waitingFor({ own, others }: Grading, cases: Case[], asked: Map<string, Asked>): Exam[] {
  return cases
    .filter(({ id }) => isWaiting(own[id], others[id]))
    .flatMap((about): Exam[] => {
      const { shown, before } = must(asked.get(about.id));
      const other = own[about.id] ? (others[about.id]?.[0] ?? null) : null;
      return shown === null ? [] : [{ about, shown, earlier: before?.shown ?? null, other }];
    });
}

function batchesOf(exams: Exam[]): Exam[][] {
  return [...Map.groupBy(exams, ({ about }) => about.site.id).values()].flatMap((ofSite) =>
    Array.from({ length: Math.ceil(ofSite.length / BATCH) }, (_, index) =>
      ofSite.slice(index * BATCH, (index + 1) * BATCH),
    ),
  );
}

/** Returns how many grades are missing. */
async function look({ name, command, own }: Grading, exams: Exam[], run: Run): Promise<number> {
  let missing = 0;
  await each(batchesOf(exams), AT_ONCE, async (batch) => {
    try {
      for (const [id, one] of await grade(graderFrom(command), batch)) {
        own[id] = [...(own[id] ?? []), one];
      }
      await run.save();
    } catch (error) {
      missing += batch.length;
      console.error(`${name}: ${error instanceof Error ? error.message : 'failed'}`);
    }
  });
  return missing;
}

/** Both of them, each with the grades of the other one. */
function gradingsOf(commands: string[], { found }: Run): Grading[] {
  const graders = commands.map((one) => {
    const at = one.indexOf('=');
    return { name: one.slice(0, at), command: one.slice(at + 1) };
  });
  const given = new Set(graders.map(({ name }) => name));
  const names = new Set([...given, ...Object.keys(found.grades)]);
  if (graders.length !== 2 || given.size !== 2 || names.size !== 2) {
    throw new Error('A run needs two graders, and always the same two.');
  }
  for (const name of names) {
    found.grades[name] ??= {};
  }
  return graders.map(({ name, command }) => {
    const [other = ''] = names.difference(new Set([name]));
    return {
      name,
      command,
      own: must(found.grades[name]),
      others: must(found.grades[other]),
    };
  });
}

await start(async () => {
  const options = readOptions();
  const sites = await loadSites(options);
  const run = await openRun(fileOf(options), sites);
  const gradings = gradingsOf(options.grader, run);
  const cases = casesOf(sites);
  const asked = new Map(run.found.asked.map((one) => [one.id, one]));
  for (const round of ['first', 'second']) {
    const missing = await allDone(
      gradings.map(async (one) => look(one, waitingFor(one, cases, asked), run)),
    );
    if (missing.some((count) => count > 0)) {
      throw new Error(`Some grades of the ${round} look are missing. Run it again.`);
    }
  }
});

// Asks everything that this run has not asked yet:
//   AI_KEY=… pnpm ask --set practice --run new-prompt --model claude-haiku --max-usd 0.4
// Without --model it asks the demo model, which costs nothing and only shows that everything works.
import process from 'node:process';
import { setTimeout as pause } from 'node:timers/promises';
import { inNanoUsd } from '@website-assistant/core';
import { PROMPT } from '@website-assistant/core/measuring';
import { ask, assistantWith, check, ProviderError } from '../src/ask.ts';
import { createBudget } from '../src/budget.ts';
import { casesOf, claimsOf } from '../src/cases.ts';
import { each } from '../src/each.ts';
import { connected, namesOf } from '../src/models.ts';
import { loadSites, readOptions, start } from './options.ts';
import { beginRun, fileOf } from './run.ts';

const AT_ONCE = 6;

await start(async () => {
  const options = readOptions();
  const names = namesOf(options.model, options.judge);
  const { AI_KEY: secret = '', AI_WORKSPACE: workspace = null } = process.env;
  const models = connected(names, { secret, region: 'world', workspace });
  const sites = await loadSites(options);
  const { found, save } = await beginRun(fileOf(options), sites, { ...names, prompt: PROMPT });
  const purse = createBudget(inNanoUsd(options['max-usd']), found.spent);
  const asking = {
    models,
    purse,
    pause: async (ms: number): Promise<void> => {
      await pause(ms);
    },
  };

  async function saveAll(): Promise<void> {
    found.spent = purse.spent();
    await save();
  }

  const assistant = assistantWith(asking);
  const done = new Set([...found.asked, ...found.checked].map(({ id }) => id));
  try {
    await each(
      casesOf(sites).filter(({ id }) => !done.has(id)),
      AT_ONCE,
      async (one) => {
        try {
          found.asked.push(await ask(assistant, one));
        } catch (error) {
          if (error instanceof ProviderError) {
            found.failed.push(error.failed);
          }
          throw error;
        }
        await saveAll();
      },
    );
    await each(
      claimsOf(sites).filter(({ id }) => !done.has(id)),
      AT_ONCE,
      async (one) => {
        found.checked.push(await check(asking, one));
        await saveAll();
      },
    );
  } finally {
    // What failed was paid for too.
    await saveAll();
  }
  console.log(`${found.asked.length} questions and ${found.checked.length} claims are done.`);
});

// The AI that this installation can use, and what opens the keys for it.
import {
  type AiProviders,
  type BackOfficeParts,
  createAnswerer,
  createKeyring,
  createLearner,
  createSearch,
  type Database,
  type MeaningDeps,
  systemClock,
} from '@website-assistant/core';
import { demoEmbedder, demoModel, demoProviders } from '@website-assistant/core/demo';
import { createProviders } from '@website-assistant/providers';
import { type WorkersAi, workersAiEmbedder } from './embedder.ts';
import { type AiSettings, isSet, namedError, neededKey } from './settings.ts';

/** What the Workers have for AI. */
export interface AiEnv extends AiSettings {
  /** Without it, the search in large sites goes by words only. */
  AI?: WorkersAi;
}

type AiParts = Pick<BackOfficeParts, 'providers' | 'secretsKey' | 'learner' | 'answerer'>;

/** As many digits as a number can hold exactly. */
const PRICE = /^\d{1,15}$/u;

function providersFrom({ DEMO_MODEL = '' }: AiSettings): AiProviders {
  const real = createProviders(fetch);
  if (DEMO_MODEL === '') {
    return real;
  }
  if (!PRICE.test(DEMO_MODEL)) {
    throw namedError('wrong setting DEMO_MODEL');
  }
  const demo = demoProviders(demoModel(undefined, Number(DEMO_MODEL)));
  return {
    ...real,
    // A new site starts with the first one, so that it answers without a key.
    models: [...demo.models, ...real.models],
    connect: (model, key) => demo.connect(model, key) ?? real.connect(model, key),
  };
}

/** What the search by meaning needs. Null when there is no model for it. */
function meaningFrom({ AI, DEMO_MODEL }: AiEnv, { vectors }: Database): MeaningDeps | null {
  const real = AI ? workersAiEmbedder(AI) : null;
  const embedder = isSet(DEMO_MODEL) ? demoEmbedder() : real;
  return embedder && { vectors, embedder, clock: systemClock };
}

/** Both Workers have the same answerer, so that staff who try a question get what a visitor would. */
export function aiFrom(env: AiEnv, database: Database): AiParts {
  const { aiKeys, money } = database;
  const providers = providersFrom(env);
  const secretsKey = neededKey('SECRETS_KEY', env);
  const meaning = meaningFrom(env, database);
  const answerer = createAnswerer({
    keyring: createKeyring({ aiKeys, providers, secret: secretsKey }),
    money,
    search: createSearch(meaning),
    clock: systemClock,
    pause: async (ms) => scheduler.wait(ms),
  });
  return { providers, secretsKey, learner: meaning && createLearner(meaning), answerer };
}

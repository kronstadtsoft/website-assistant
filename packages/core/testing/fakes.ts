// Small stand-ins for what the product gets from outside.
import type { Keyring } from '../src/ai/keyring.ts';
import { type Answerer, type AnswererParts, createAnswerer } from '../src/answer/answerer.ts';
import { clerk, demoModel, demoProviders, type Prompted } from '../src/answer/demo-model.ts';
import type { ChatModel } from '../src/answer/model.ts';
import type { ModelPair } from '../src/answer/model-tasks.ts';
import type { BackOfficeParts } from '../src/back-office.ts';
import type { Database } from '../src/database.ts';
import { demoEmbedder } from '../src/knowledge/demo-embedder.ts';
import type { MeaningDeps } from '../src/knowledge/learned.ts';
import { createLearner } from '../src/knowledge/learner.ts';
import { createSearch } from '../src/knowledge/search.ts';
import type { BlobStore } from '../src/shared/blobs.ts';
import { type Bytes, newKey } from '../src/shared/seal.ts';
import type { Ids } from '../src/shared/secrets.ts';
import type { Clock } from '../src/shared/time.ts';
import { testWebsite } from './website.ts';

interface MemoryBlobs extends BlobStore {
  files: Map<string, Bytes>;
}

function memoryBlobs(): MemoryBlobs {
  const files = new Map<string, Bytes>();
  return {
    files,
    read: async (name) => files.get(name) ?? null,
    async write(name, data) {
      files.set(name, data);
    },
    async list(prefix, { before } = {}) {
      return [...files.keys()]
        .filter((name) => name.startsWith(prefix))
        .filter((name) => before === undefined || name < before)
        .toSorted();
    },
    async remove(names) {
      for (const name of names) {
        files.delete(name);
      }
    },
  };
}

export interface TestClock extends Clock {
  at: number;
}

/** Time stands still until a test moves `at`. */
export function testClock(at = Date.UTC(2026, 0, 15, 10)): TestClock {
  return {
    at,
    now() {
      return this.at;
    },
  };
}

/** As long as a real one. */
const SECRET_LENGTH = 64;

export function testIds(): Ids {
  let count = 0;
  function next(): string {
    count += 1;
    return String(count).padStart(4, '0');
  }
  return { id: () => `id-${next()}`, secret: () => next().padStart(SECRET_LENGTH, '0') };
}

export interface RecordedModel extends ChatModel {
  /** What it was asked. */
  calls: Prompted[];
}

/** The demo model, for tests that look at what it was asked. */
export function recordedModel(
  reply: (asked: Prompted) => unknown = clerk,
  price = 0,
): RecordedModel {
  const calls: Prompted[] = [];
  function record({ system, reading, prompt }: Prompted): unknown {
    calls.push({ system, reading, prompt });
    return reply({ system, reading, prompt });
  }
  return { ...demoModel(record, price), calls };
}

/** Gives these models to every site. */
export function keyringOf(pair: ModelPair): Pick<Keyring, 'pairFor'> {
  return { pairFor: async () => ({ ok: true, it: pair }) };
}

export interface TestParts extends BackOfficeParts {
  clock: TestClock;
  files: { backups: MemoryBlobs; deleted: MemoryBlobs };
}

function meaningOf({ database, clock }: Pick<TestParts, 'database' | 'clock'>): MeaningDeps {
  return { vectors: database.vectors, embedder: demoEmbedder(), clock };
}

/** This model answers. It spends the money of this database, and knows its texts. */
export function answererWith(
  model: ChatModel,
  { database, clock }: Pick<TestParts, 'database' | 'clock'>,
  changes: Partial<AnswererParts> = {},
): Answerer {
  return createAnswerer({
    keyring: keyringOf({ writer: model, judge: model }),
    money: database.money,
    search: createSearch(meaningOf({ database, clock })),
    clock,
    pause: async () => {},
    ...changes,
  });
}

/** A back office in memory, around this database. */
export function testParts(database: Database): TestParts {
  const clock = testClock();
  return {
    database,
    answerer: answererWith(demoModel(), { database, clock }),
    learner: createLearner(meaningOf({ database, clock })),
    files: { backups: memoryBlobs(), deleted: memoryBlobs() },
    backupKey: newKey(),
    secretsKey: newKey(),
    providers: demoProviders(),
    notifiers: { email: null, webhook: null },
    reader: testWebsite(),
    panel: 'https://panel.example.com',
    clock,
    ids: testIds(),
  };
}

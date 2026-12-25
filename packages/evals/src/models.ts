// The models that are measured. One key pays for both of them, so they have the same provider.
import type { AiKey, ModelPair } from '@website-assistant/core';
import { demoModel } from '@website-assistant/core/demo';
import { createProviders } from '@website-assistant/providers';

const DEMO = 'demo';

export interface Names {
  writer: string;
  judge: string;
}

export function namesOf(writer: string, judge?: string): Names {
  if (writer === DEMO) {
    return { writer: DEMO, judge: DEMO };
  }
  const { models } = createProviders(fetch);
  const first = models.find(({ id }) => id === writer);
  const second = models.find(({ id }) => id === (judge ?? first?.judge));
  if (!first || !second) {
    throw new Error(`There are only these models: ${models.map(({ id }) => id).join(', ')}`);
  }
  if (first.provider !== second.provider) {
    throw new Error('The model that checks needs the same key, so it must have the same provider.');
  }
  return { writer: first.id, judge: second.id };
}

export function connected({ writer, judge }: Names, key: AiKey): ModelPair {
  if (writer === DEMO) {
    return { writer: demoModel(), judge: demoModel() };
  }
  const { connect } = createProviders(fetch);
  const [first, second] = [connect(writer, key), connect(judge, key)];
  if (key.secret === '') {
    throw new Error('AI_KEY is missing');
  }
  if (!first || !second) {
    throw new Error('This key does not fit these models.');
  }
  return { writer: first, judge: second };
}

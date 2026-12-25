// A site with more text than an answer can read: on real Workers, with everything that they need for the search.
import type { Draft, Trace } from '@website-assistant/core';
import { sampleDraft } from '@website-assistant/core/testing';
import type { Browser } from '@website-assistant/identity/testing/browser';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { publishDemo, readDemo } from '../local/demo.ts';
import { type Installation, startInstallation } from '../testing/installation.ts';
import { openChat, type Visitor } from '../testing/visitor.ts';

const EVERY_HOUR = '7 * * * *';
const TEXTS = 20;
const HOW_MUCH = 'Cât costă revizia de bicicletă?';

/** Nine long parts about something else. */
function catalogue(number: number): Draft {
  const parts = Array.from({ length: 9 }, (_, index) => {
    const name = `Produs ${number}.${index}`;
    return `## ${name}\n\n${`${name} este pe stoc în depozitul nostru. `.repeat(25)}`;
  });
  return sampleDraft(parts.join('\n\n'), { title: `Catalog ${number}` });
}

describe('a large site', () => {
  let place: Installation;
  let owner: Browser;
  let visitor: Visitor;

  beforeAll(async () => {
    place = await startInstallation();
    owner = await place.newOwner('ana');
    const demo = await readDemo();
    const more = Array.from({ length: TEXTS }, (_, index) => catalogue(index));
    await publishDemo(owner, { ...demo, texts: [...more, ...demo.texts] });
    visitor = await openChat(place);
  }, 60_000);

  afterAll(async () => place.close());

  async function howItWasFound(): Promise<string | undefined> {
    const param = { site: 'demo' };
    const listed = await owner.panel.sites[':site'].turns.$get({ param, query: {} });
    const { entries } = await listed.json();
    const id = entries[0]?.conversation ?? '';
    const answer = await owner.panel.conversations[':id'].$get({ param: { id } });
    const { turns } = await answer.json();
    const trace = turns.at(-1)?.record?.trace ?? '';
    const kept = await owner.panel.traces[':id'].$get({ param: { id: trace } });
    const { spans }: Pick<Trace, 'spans'> = kept.ok ? await kept.json() : { spans: [] };
    return spans.find(({ name }) => name === 'find')?.fields?.reason;
  }

  it('is searched by words until the timer has learned it', async () => {
    const { text } = await visitor.answerTo(HOW_MUCH);
    expect(text).toContain('150 de lei');
    await expect.poll(howItWasFound).toBe('words');
  });

  it('is searched by meaning too, after that', async () => {
    expect(await place.timer(EVERY_HOUR)).toMatchObject({ outcome: 'ok' });
    const { text } = await visitor.answerTo(HOW_MUCH);
    expect(text).toContain('150 de lei');
    await expect.poll(howItWasFound).toBe('meaning');
  });
});

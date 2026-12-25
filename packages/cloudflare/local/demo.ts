// A small bicycle workshop, for the local app and the tests.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Draft, SiteSettings } from '@website-assistant/core';
import type { Browser } from '@website-assistant/identity/testing/browser';
import { z } from 'zod';

const Demo = z.object({ id: z.string(), settings: SiteSettings, texts: z.array(Draft) });
export type Demo = z.infer<typeof Demo>;
/** The revision that a new text begins with. */
const FIRST = 1;

export async function readDemo(): Promise<Demo> {
  const file = path.join(import.meta.dirname, 'demo.json');
  return Demo.parse(JSON.parse(await readFile(file, 'utf8')));
}

/**
 * Makes the site and publishes its texts. What is there already stays, so this can go on where it was interrupted.
 * Gives the identifier of each text, by its title.
 */
export async function publishDemo({ panel }: Browser, demo: Demo): Promise<Map<string, string>> {
  const { id, settings, texts } = demo;
  const param = { site: id };
  const sites = await succeeded(panel.sites.$get());
  const known = await sites.json();
  if (!known.some((site) => site.id === id)) {
    await succeeded(panel.sites.$post({ json: { id, settings } }));
  }
  const listed = await succeeded(panel.sites[':site'].texts.$get({ param }));
  const there = await listed.json();
  const made = new Map<string, string>();
  for (const draft of texts) {
    const before = there.find(({ title }) => title === draft.title);
    const text = before?.id ?? (await create(draft));
    if ((before?.published ?? null) === null) {
      const json = { expected: 0, revision: FIRST };
      await succeeded(panel.texts[':text'].published.$put({ param: { text }, json }));
    }
    made.set(draft.title, text);
  }
  return made;

  async function create(draft: Draft): Promise<string> {
    const text = crypto.randomUUID();
    await succeeded(panel.sites[':site'].texts.$post({ param, json: { id: text, draft } }));
    return text;
  }
}

/** The answer to a request of the panel, or an error that says which one was refused. */
export async function succeeded<Answer extends Response>(asked: Promise<Answer>): Promise<Answer> {
  const answer = await asked;
  if (!answer.ok) {
    throw new Error(`${answer.url} answered ${answer.status}`);
  }
  return answer;
}

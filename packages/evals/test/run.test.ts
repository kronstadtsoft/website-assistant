import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { beginRun, openRun } from '../scripts/run.ts';
import { sampleAsked, sampleQuestion, sampleSite } from '../testing/sample.ts';

const MEASURED = { writer: 'claude-haiku', judge: 'claude-haiku-thinking', prompt: '9' };

describe('the file of a run', () => {
  let folder = '';
  let file = '';

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'evals-'));
    file = path.join(folder, 'results', 'new.practice.json');
  });

  afterEach(async () => {
    await rm(folder, { recursive: true });
  });

  it('holds what the next command goes on with', async () => {
    const { found, save } = await beginRun(file, [sampleSite()], MEASURED);
    found.asked.push(sampleAsked('q-hours', 'De luni.'));
    found.spent = 12;
    await save();
    const again = await beginRun(file, [sampleSite()], MEASURED);
    expect(again.found).toStrictEqual(found);
    expect((await openRun(file, [sampleSite()])).found).toStrictEqual(found);
  });

  it('is whole and has everything after several saves at once', async () => {
    const { found, save } = await beginRun(file, [sampleSite()], MEASURED);
    await Promise.all(
      Array.from({ length: 20 }, async (_, index) => {
        found.asked.push(sampleAsked(`q-${index}`, 'De luni.'));
        await save();
      }),
    );
    expect((await openRun(file, [])).found.asked).toHaveLength(20);
    expect(await readdir(path.dirname(file))).toStrictEqual(['new.practice.json']);
  });

  it('is never about two models or two prompts', async () => {
    const { save } = await beginRun(file, [sampleSite()], MEASURED);
    await save();
    const other = { ...MEASURED, prompt: '10' };
    await expect(beginRun(file, [sampleSite()], other)).rejects.toThrow('This run measures');
  });

  it('can get another site, but no site that has changed', async () => {
    const { save } = await beginRun(file, [sampleSite()], MEASURED);
    await save();
    const second = sampleSite({ id: 'second' });
    const changed = sampleSite({ questions: [sampleQuestion({ q: 'Când e închis?' })] });
    await expect(openRun(file, [second])).rejects.toThrow('did not ask on second');
    await expect(beginRun(file, [changed], MEASURED)).rejects.toThrow('the site has changed');
    const more = await beginRun(file, [sampleSite(), second], MEASURED);
    expect(Object.keys(more.found.sites)).toStrictEqual(['magazin', 'second']);
  });

  it('has to be there for the grades', async () => {
    await expect(openRun(file, [sampleSite()])).rejects.toThrow('Ask first');
  });
});

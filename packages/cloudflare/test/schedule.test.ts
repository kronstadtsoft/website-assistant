import { CHORES } from '@website-assistant/core/values';
import { describe, expect, it } from 'vitest';
import { unstable_readConfig as readConfig } from 'wrangler';
import { configOf } from '../scripts/wrangler.ts';
import { SCHEDULE } from '../src/platform/schedule.ts';

describe('the timer', () => {
  it('is set in Cloudflare for every time, and for no other', () => {
    const { triggers } = readConfig({ config: configOf('admin') });
    expect(triggers.crons).toStrictEqual(SCHEDULE.map(({ cron }) => cron));
  });

  it('does every chore once', () => {
    const done = SCHEDULE.flatMap(({ chores }) => chores);
    expect(done.toSorted()).toStrictEqual(CHORES.toSorted());
  });
});

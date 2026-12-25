import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/shared/time.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { visit } from '../../testing/shop/visitor.ts';

describe('what a site was used for', () => {
  it('is there for this month and for the ones before', async () => {
    const visitor = await visit();
    const { staff, parts } = visitor.shop;
    await visitor.ask('Când sunteți deschiși?');
    const january = await staff.sites.usage(SITE, null);
    expect(january).toMatchObject({ month: '2026-01', thisMonth: '2026-01' });
    const { days, spent } = january;
    expect(days).toMatchObject([{ conversations: 1, answers: { answered: 1 } }]);
    expect(spent).toBe(0);

    parts.clock.at += 40 * DAY;
    const february = await staff.sites.usage(SITE, null);
    expect(february).toMatchObject({ month: '2026-02', days: [], spent: 0 });
    const before = await staff.sites.usage(SITE, '2026-01');
    expect(before).toMatchObject({ month: '2026-01', thisMonth: '2026-02', since: '2026-01-15' });
    expect(before.days).toStrictEqual(days);
  });
});

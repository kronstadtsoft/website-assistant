import { expect, it } from 'vitest';
import { type Current, NOW, SITE } from './given.ts';

export const TRACE = {
  id: 'x',
  kind: 'answer',
  site: SITE,
  startedAt: NOW,
  ms: 12,
  outcome: 'answered',
  spans: [{ name: 'write', at: 0, ms: 3, ok: true, fields: { tokensIn: 5 } }],
};

export function traceTests(current: Current): void {
  it('keeps traces, once each, until they are too old', async () => {
    const { main, other } = current();
    const { traces } = main;
    await traces.save(TRACE);
    await traces.save({ ...TRACE, outcome: 'other' });
    expect(await traces.get('x')).toStrictEqual(TRACE);
    expect(await other.traces.get('x')).toBeNull();
    expect(await traces.expire(NOW)).toBe(0);
    expect(await traces.expire(NOW + 1)).toBe(1);
    expect(await traces.get('x')).toBeNull();
  });
}

import { describe, expect, it } from 'vitest';
import {
  answering,
  BUSY,
  FINAL,
  HELD,
  JUDGE,
  REQUEST,
  spent,
  WRITER,
} from '../../testing/answering.ts';
import { fillerTexts, testClock } from '../../testing/index.ts';

describe('the money for one answer', () => {
  it('is held before the first call and settled once with what was really spent', async () => {
    const { hold, settle, answer } = answering();
    const costs = [spent(WRITER, 1), spent(JUDGE, 1)];
    expect(await answer()).toMatchObject({ outcome: 'answered', record: { costs } });
    const caps = { month: 5_000_000_000, day: 1_000_000_000 };
    expect(hold.mock.calls).toStrictEqual([
      [{ site: 'shop', amount: HELD, caps, now: testClock().at, by: null }],
    ]);
    const held = { site: 'shop', day: '2026-01-15', amount: HELD };
    expect(settle.mock.calls).toStrictEqual([[held, costs]]);
  });

  it('sends nothing when it cannot be held', async () => {
    const { writer, settle, answer } = answering({ cap: HELD - 1 });
    expect(await answer()).toMatchObject({ outcome: 'fallback', record: { reason: 'budget' } });
    expect(writer.calls).toHaveLength(0);
    expect(settle).not.toHaveBeenCalled();
  });

  it('is not held when there is no text to answer from', async () => {
    const { hold, answer } = answering();
    const { record } = await answer({ ...REQUEST, texts: [] });
    expect(record.reason).toBe('no texts');
    expect(hold).not.toHaveBeenCalled();
  });

  it('is held for a greeting too, although nothing of a large site is like it', async () => {
    const { hold, answer } = answering();
    const said = await answer({ ...REQUEST, question: 'Salut!', texts: fillerTexts() });
    expect(said).toMatchObject({ outcome: 'small_talk', record: { reason: 'small talk' } });
    expect(hold).toHaveBeenCalledOnce();
  });

  it('is settled with the highest price of a call when that is all that is known', async () => {
    const { settle, answer } = answering({ writer: [{ ...BUSY, nanoUsd: WRITER.highest }] });
    expect(await answer()).toMatchObject({ outcome: 'answered' });
    const wrote = { ...spent(WRITER, 2), nanoUsd: WRITER.highest + WRITER.real };
    expect(settle).toHaveBeenCalledExactlyOnceWith(expect.anything(), [wrote, spent(JUDGE, 1)]);
  });
});

describe('a call that fails', () => {
  it('is made once more after a moment, and both count as spent', async () => {
    const { writer, pause, settle, answer } = answering({ writer: [BUSY] });
    const costs = [spent(WRITER, 2), spent(JUDGE, 1)];
    expect(await answer()).toMatchObject({ outcome: 'answered', record: { costs } });
    expect(writer.calls).toHaveLength(2);
    const waits = pause.mock.calls.flat();
    expect(waits).toHaveLength(1);
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(300);
    expect(Math.max(...waits)).toBeLessThanOrEqual(500);
    expect(settle).toHaveBeenCalledExactlyOnceWith(expect.anything(), costs);
  });

  it('is not made a third time, and what it cost is settled', async () => {
    const { writer, judge, settle, answer } = answering({ writer: [BUSY, BUSY] });
    expect(await answer()).toMatchObject({ outcome: 'failed', record: { reason: 'error' } });
    expect([writer.calls.length, judge.calls.length]).toStrictEqual([2, 0]);
    expect(settle).toHaveBeenCalledExactlyOnceWith(expect.anything(), [spent(WRITER, 2)]);
  });

  it('is not made again when that cannot help', async () => {
    const { writer, pause, settle, answer } = answering({ writer: [FINAL] });
    expect(await answer()).toMatchObject({ outcome: 'failed', record: { reason: 'error' } });
    expect(writer.calls).toHaveLength(1);
    expect(pause).not.toHaveBeenCalled();
    expect(settle).toHaveBeenCalledExactlyOnceWith(expect.anything(), [spent(WRITER, 1)]);
  });

  it('while the answer is checked, leaves no answer', async () => {
    const { settle, answer } = answering({ judge: [FINAL] });
    const nothing = { outcome: 'failed', text: null, used: [], record: { reason: 'error' } };
    expect(await answer()).toMatchObject(nothing);
    const costs = [spent(WRITER, 1), spent(JUDGE, 1)];
    expect(settle).toHaveBeenCalledExactlyOnceWith(expect.anything(), costs);
  });
});

describe('the time for one answer', () => {
  it('is for all its calls together, and the last one gets what is left', async () => {
    const { writer, judge, answer } = answering({ takes: 12_000, writer: [BUSY], judge: [BUSY] });
    await answer();
    expect([writer.allowed, judge.allowed]).toStrictEqual([
      [20_000, 20_000],
      [20_000, 9000],
    ]);
  });

  it('is not spent on a call that would only be given up', async () => {
    const { writer, judge, answer } = answering({ takes: 43_500 });
    expect(await answer()).toMatchObject({ outcome: 'failed' });
    expect([writer.calls.length, judge.calls.length]).toStrictEqual([1, 0]);
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { clerk } from '../../src/answer/demo-model.ts';
import type { WrittenSentence } from '../../src/answer/sentences.ts';
import { must } from '../../src/shared/must.ts';
import { answering, HOURS, REQUEST, spent, WRITER } from '../../testing/answering.ts';
import { sampleText } from '../../testing/index.ts';

describe('the check', () => {
  const body = `${HOURS}\n\nNumărul nou: 0799 999 999.\n\nDe sărbători este închis.`;
  const page = sampleText(body, { kind: 'page', title: 'Program', url: 'https://a.test/program' });

  it('reads what stands beside the answer, but nobody reads a number that only a page has', async () => {
    const { writer, judge, answer } = answering();
    await answer({ ...REQUEST, texts: [page] });
    expect(must(judge.calls[0]).reading).toContain('De sărbători este închis.');
    const read = JSON.stringify([...writer.calls, ...judge.calls]);
    expect(read).toContain('Numărul nou: ▮.');
    expect(read).not.toContain('0799');
  });

  it('reads what was said before, because the question can refer to it', async () => {
    const { judge, answer } = answering();
    const earlier = [{ question: 'Aveți teren de tenis?', answer: null }];
    await answer({ ...REQUEST, earlier });
    expect(must(judge.calls[0]).prompt).toContain('teren de tenis');
  });

  it('does not hear of a contact again that the team has taken away', async () => {
    const { writer, answer } = answering();
    const earlier = [{ question: 'Ce număr aveți?', answer: 'Sunați la 0733 000 011.' }];
    await answer({ ...REQUEST, earlier });
    expect(must(writer.calls[0]).prompt).toContain('Sunați la ▮.');
  });

  it('refuses a mark, and a number that goes on in the next sentence', async () => {
    const marked = [{ text: 'Sunați la ▮.', from: [2] }];
    const split = [
      { text: 'Sunați la 0799 99', from: [2] },
      { text: '9 999.', from: [2] },
    ];
    for (const written of [marked, split]) {
      const { answer } = answering({ reply: writes(written), check: agrees });
      const { text, record } = await answer({ ...REQUEST, texts: [page] });
      expect([text, record.reason]).toStrictEqual([null, 'not supported']);
      expect(new Set(record.sentences.map(({ check }) => check))).toStrictEqual(
        new Set(['not confirmed']),
      );
    }
  });

  it('is not paid for when it is known before that the answer cannot be shown', async () => {
    const written = [
      { text: HOURS, from: [2] },
      { text: 'Sunați la 0799 999 999.', from: [3] },
    ];
    const { judge, answer } = answering({ reply: writes(written), check: agrees });
    const { record } = await answer({ ...REQUEST, texts: [page] });
    expect(judge.calls).toStrictEqual([]);
    expect(record.sentences.map(({ check }) => check)).toStrictEqual([
      'not checked',
      'not confirmed',
    ]);
  });

  it('does not show a number in the title of a page either', async () => {
    const { answer } = answering();
    const titled = { ...page, title: 'Program, tel. 0799 999 999' };
    expect(await answer({ ...REQUEST, texts: [titled] })).toMatchObject({
      outcome: 'answered',
      used: [{ title: 'https://a.test/program' }],
    });
    const url = 'https://a.test/0799999999';
    expect(await answer({ ...REQUEST, texts: [{ ...titled, url }] })).toMatchObject({
      used: [{ title: 'a.test', url: null }],
    });
    const withPort = { ...titled, title: 'Vezi Evil.App', url: 'https://a.test:8443/0799999999' };
    expect(await answer({ ...REQUEST, texts: [withPort] })).toMatchObject({
      used: [{ title: 'a.test:8443', url: null }],
    });
  });

  it('names the text that confirms a number too, so that the answer goes with it', async () => {
    const phone = sampleText('Telefon: 0722 123 456.', { textId: 'phone' });
    const written = [{ text: `${HOURS} Sunați la 0722 123 456.`, from: [3] }];
    const { answer } = answering({ reply: writes(written), check: agrees });
    const answered = await answer({ ...REQUEST, texts: [phone, page] });
    expect(answered).toMatchObject({
      used: [{ textId: page.textId }],
      behind: [{ textId: page.textId }, { textId: 'phone' }],
    });
  });

  it('names it also for a number in the title of a page', async () => {
    const phone = sampleText('Telefon: 0722 123 456.', { textId: 'phone' });
    const titled = { ...page, title: 'Program, tel. 0722 123 456' };
    const { answer } = answering({ reply: writes([{ text: HOURS, from: [3] }]), check: agrees });
    expect(await answer({ ...REQUEST, texts: [phone, titled] })).toMatchObject({
      used: [{ title: titled.title }],
      behind: [{ textId: page.textId }, { textId: 'phone' }],
    });
  });
});

function writes(sentences: WrittenSentence[]): typeof clerk {
  return () => ({ kind: 'answer', sentences });
}
function nearIt(): unknown {
  return { sentences: [], tells: 'something else' };
}
/** Has nothing against two sentences. */
function agrees(): unknown {
  const verdicts = [1, 2].map((sentence) => ({ sentence, problem: '', verdict: 'supported' }));
  return { sentences: verdicts, tells: 'what was asked' };
}

describe('a text that is shown word for word', () => {
  const RULE = 'Avem gluten.\n\nÎntreabă la casă înainte să comanzi.';
  const texts = [sampleText(HOURS), sampleText(RULE, { textId: 'b', isExact: true })];
  /** From the contacts, the hours, and the two paragraphs of the rule. */
  const written = [
    { text: HOURS, from: [2] },
    { text: 'Folosim gluten.', from: [3] },
    { text: 'E bine să întrebi.', from: [4, 2] },
  ];

  it('takes the place of what the model wrote from it, once', async () => {
    const { judge, answer } = answering({ reply: writes(written) });
    const text = `${HOURS}\n\n${RULE}`;
    expect(await answer({ ...REQUEST, texts })).toMatchObject({
      outcome: 'answered',
      text,
      used: [{ textId: 'a' }, { textId: 'b' }],
      record: {
        sentences: [
          { text: HOURS, check: 'passed' },
          { text: RULE, from: [1, 2], check: 'exact' },
        ],
      },
    });
    expect(must(judge.calls[0]).prompt).toContain('Avem gluten.');
    expect(must(judge.calls[0]).prompt).not.toContain('Folosim gluten.');
  });

  it('is not shown when it does not answer the question', async () => {
    const { answer } = answering({ reply: writes(written.slice(1, 2)), check: nearIt });
    expect(await answer({ ...REQUEST, texts })).toMatchObject({
      outcome: 'fallback',
      text: null,
      record: { reason: 'not in the texts' },
    });
  });
});

describe('the reply of the writer', () => {
  const sentence = { text: HOURS, from: [2] };

  it.each([
    ['small_talk', 'small_talk', 'small talk', []],
    ['off_topic', 'off_topic', 'off topic', []],
    ['unknown', 'fallback', 'not in the texts', []],
    ['answer', 'fallback', 'not in the texts', []],
    ['answer', 'fallback', 'too long', Array.from({ length: 7 }, () => sentence)],
    ['answer', 'fallback', 'too long', [{ ...sentence, text: 'a'.repeat(601) }]],
  ])(
    '%s becomes %s because of "%s", and nothing is checked',
    async (kind, outcome, reason, sentences) => {
      const { judge, answer } = answering({ reply: () => ({ kind, sentences }) });
      const costs = [spent(WRITER, 1)];
      expect(await answer()).toMatchObject({
        outcome,
        text: null,
        used: [],
        record: { reason, costs },
      });
      expect(judge.calls).toStrictEqual([]);
    },
  );
});

describe('the second answer', () => {
  const wrong = { kind: 'answer', sentences: [{ text: 'Mereu deschis.', from: [2] }] };

  it('is the one that the team sees when it is too long', async () => {
    const long = { text: 'a'.repeat(601), from: [2] };
    const { answer } = answering({
      reply: vi
        .fn<typeof clerk>(() => ({ kind: 'answer', sentences: [long] }))
        .mockReturnValueOnce(wrong),
      check: () => ({ sentences: [], tells: 'what was asked' }),
    });
    expect(await answer()).toMatchObject({
      outcome: 'fallback',
      text: null,
      record: { reason: 'too long', sentences: [{ text: long.text, check: 'not checked' }] },
    });
  });

  it.each([
    ['unknown', 'fallback', 'not supported', 1],
    ['small_talk', 'small_talk', 'small talk', 0],
  ])('%s ends as %s because of "%s"', async (kind, outcome, reason, count) => {
    const reply = vi.fn<typeof clerk>(() => ({ kind, sentences: [] })).mockReturnValueOnce(wrong);
    const { answer } = answering({
      reply,
      check: () => ({ sentences: [], tells: 'what was asked' }),
    });
    const { record, ...answered } = await answer();
    expect(answered.outcome).toBe(outcome);
    expect(record.reason).toBe(reason);
    expect(record.sentences).toHaveLength(count);
  });
});

describe('a reply that cannot be read', () => {
  it('gives the contacts, because asking again would only cost the same again', async () => {
    const { writer, answer } = answering({ reply: () => 'no json' });
    expect(await answer()).toMatchObject({ outcome: 'fallback', record: { reason: 'error' } });
    expect(writer.calls).toHaveLength(1);
  });

  it('of the check leaves the answer that was written last for the team', async () => {
    const [first, second] = ['Mereu deschis.', HOURS].map((text) => ({
      kind: 'answer',
      sentences: [{ text, from: [2] }],
    }));
    const { answer } = answering({
      reply: vi.fn<typeof clerk>(() => second).mockReturnValueOnce(first),
      check: vi
        .fn<() => unknown>(() => 'no json')
        .mockReturnValueOnce({ sentences: [], tells: 'what was asked' }),
    });
    expect((await answer()).record).toMatchObject({
      reason: 'error',
      sentences: [{ text: HOURS, check: 'not checked' }],
    });
  });
});

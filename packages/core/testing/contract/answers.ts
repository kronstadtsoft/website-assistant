import { expect, it } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { DAY } from '../../src/shared/time.ts';
import { sampleDraft, sampleSettings } from '../samples.ts';
import {
  actOf,
  type Current,
  FIRST,
  finishOf,
  givenChat,
  givenSite,
  givenText,
  NOW,
  SITE,
  turnOf,
} from './given.ts';

/** What an answer from this revision of the text `a` leaves behind. */
function from(revision: number): { behind: { textId: string; revision: number }[] } {
  return { behind: [{ textId: 'a', revision }] };
}

/** What an answer gets to work with, and when it may be stored. */
export function answerTests(current: Current): void {
  it('a new question comes with the site, its public texts and the last answers, oldest first', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a', body: 'unu' });
    await givenText(main, owner, { id: 'draft', isDraft: true });
    await givenText(main, owner, { id: 'over', endsAt: NOW + 9 });
    await givenText(main, owner, { id: 'later', startsAt: NOW + 10 });
    await main.sites.create(actOf(owner), { id: 'blog', settings: sampleSettings() });
    await givenText(main, owner, { id: 'blog', site: 'blog' });
    const visitor = await givenChat(main);
    for (const index of [0, 1, 2]) {
      const turn = turnOf(`t${index}`, { question: `q${index}`, now: NOW + index });
      await main.chats.begin(visitor, turn);
      await main.chats.finish(finishOf(`t${index}`, `a${index}`, from(1)));
    }
    await main.chats.begin(visitor, turnOf('unknown', { now: NOW + 3 }));
    await main.chats.finish(finishOf('unknown', null));
    expect(await main.chats.begin(visitor, turnOf('t', { now: NOW + 9 }))).toStrictEqual({
      state: 'new',
      conversation: must(await main.chats.read('c', NOW)).conversation,
      site: { id: SITE, settings: sampleSettings() },
      earlier: [
        { question: 'q2', answer: 'a2', ...from(1) },
        { question: 'Când?', answer: null, behind: [] },
      ],
      texts: [
        {
          kind: 'text',
          textId: 'a',
          revision: 1,
          title: 'Program',
          body: 'unu',
          url: null,
          isExact: false,
        },
      ],
    });
  });

  it('keeps the chat for longer, and everything about the answer', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a' });
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t'));
    const finish = finishOf('t', 'da', { ...from(1), at: NOW + 5, expiresAt: NOW + 9 * DAY });
    const turn = {
      id: 't',
      conversation: 'c',
      question: 'Când?',
      answer: 'da',
      outcome: 'answered',
      sources: finish.sources,
      record: finish.record,
      helpful: null,
      startedAt: NOW,
    };
    expect(await main.chats.finish(finish)).toStrictEqual(turn);
    const conversation = { expiresAt: NOW + 9 * DAY };
    expect(await main.chats.read('c', NOW)).toMatchObject({ conversation, turns: [turn] });
    // A backup may know that day already, and would bring the chat back if it went earlier.
    await main.chats.begin(visitor, turnOf('u'));
    await main.chats.finish(finishOf('u', null, { expiresAt: NOW + 2 * DAY }));
    expect(await main.chats.read('c', NOW)).toMatchObject({ conversation });
  });

  it('is not stored when a text behind it is not public any more, in exactly that revision', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a' });
    const visitor = await givenChat(main);
    await main.texts.save(actOf(owner), { id: 'a', expected: 1, draft: sampleDraft('doi') });
    await main.chats.begin(visitor, turnOf('t'));
    await main.texts.publish(actOf(owner), { id: 'a', revision: 2, expected: 1 });
    expect(await main.chats.finish(finishOf('t', 'vechi', from(1)))).toMatchObject({
      outcome: 'fallback',
      answer: null,
      sources: [],
      record: { reason: 'withdrawn' },
    });
    expect(await main.chats.list({ site: SITE, text: 'vechi' }, FIRST)).toMatchObject({
      entries: [],
    });
    await main.chats.begin(visitor, turnOf('u'));
    // Two sentences can come from the same text.
    const twice = { behind: [...from(2).behind, ...from(2).behind] };
    expect(await main.chats.finish(finishOf('u', 'nou', twice))).toMatchObject({ answer: 'nou' });
  });

  it('is not stored when the site was switched off, or a text has reached its end', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a', endsAt: NOW + 5 });
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t'));
    const late = await main.chats.finish(finishOf('t', 'x', { ...from(1), at: NOW + 5 }));
    await main.chats.begin(visitor, turnOf('u'));
    await main.sites.use(actOf(owner), { id: SITE, version: null, expected: 0 });
    const off = await main.chats.finish(finishOf('u', 'x'));
    expect([late?.record?.reason, off?.record?.reason]).toStrictEqual(['withdrawn', 'withdrawn']);
  });
}

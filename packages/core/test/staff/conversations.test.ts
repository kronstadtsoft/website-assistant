import { describe, expect, it, vi } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { everythingIn } from '../../testing/index.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { visit, WHEN } from '../../testing/shop/visitor.ts';

describe('the conversation desk', () => {
  it('shows a question, its chat and what happened behind the answer', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { database } = visitor.shop.parts;
    const trace = must(visitor.traces[0]);
    await database.traces.save(trace);
    const { conversations } = visitor.shop.staff;
    const { entries } = await conversations.list({ site: SITE });
    const listed = must(entries[0]);
    expect(listed).toMatchObject({ question: WHEN, reason: 'shown' });
    const { turns } = await conversations.read(listed.conversation);
    expect(turns).toMatchObject([{ record: { trace: trace.id } }]);
    expect(await conversations.trace(trace.id)).toStrictEqual(trace);
  });

  it('deletes a chat, and notes it for every restore', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { staff, deletions } = visitor.shop;
    const [turn] = await visitor.turns();
    const { conversation } = must(turn);
    await staff.conversations.remove(conversation);
    expect(await deletions.all()).toMatchObject({ chats: new Set([conversation]) });
    expect(await visitor.chat.history(visitor.caller)).toBeNull();
    await expect(staff.conversations.remove(conversation)).rejects.toThrow('not found');
    await expect(staff.conversations.trace('none')).rejects.toThrow('not found');
  });

  it('notes nothing for a name that is no chat', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { staff, deletions } = visitor.shop;
    const [turn] = await visitor.turns();
    const { conversation } = must(turn);
    await expect(staff.conversations.remove(`x/${conversation}`)).rejects.toThrow('not found');
    expect(await deletions.all()).toMatchObject({ chats: new Set() });
  });

  it('deletes nothing when it cannot be noted, so that no restore brings it back', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { staff, parts, deletions } = visitor.shop;
    const write = vi.spyOn(parts.files.deleted, 'write');
    write.mockRejectedValueOnce(new Error('offline'));
    const [turn] = await visitor.turns();
    const { conversation } = must(turn);
    await expect(staff.conversations.remove(conversation)).rejects.toThrow('offline');
    expect(await staff.conversations.read(conversation)).toMatchObject({ turns: [{ id: 't' }] });
    await staff.conversations.remove(conversation);
    expect(await deletions.all()).toMatchObject({ chats: new Set([conversation]) });
    expect(JSON.stringify(await everythingIn(parts.database))).not.toContain(WHEN);
    const { entries } = await staff.audit(null);
    expect(entries[0]).toMatchObject({ action: 'conversation.deleted' });
  });

  it('gives them to take along, but not to everybody who reads them', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { shop } = visitor;
    const taken = await shop.staff.conversations.export({ site: SITE });
    expect(taken).toMatchObject({ entries: [{ question: WHEN }], next: null });
    const editor = await shop.staffAs('editor');
    const refused = editor.conversations.export({ site: SITE });
    await expect(refused).rejects.toThrow('not allowed');
  });
});

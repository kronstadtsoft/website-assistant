import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Span, Trace } from '@website-assistant/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Steps } from '../src/conversations/steps.tsx';
import { words } from '../src/messages/messages.ts';

const { foundBy, meaningFailed, outcomes } = words.conversations;

/** What the page says beside a step that ended like this. */
function noteOn(step: Pick<Span, 'fields'> & Partial<Span>): string | undefined {
  const spans = [{ name: 'find', at: 0, ms: 5, ok: true, ...step }];
  const trace: Trace = {
    id: 't',
    kind: 'answer',
    site: 'shop',
    startedAt: 0,
    ms: 9,
    outcome: 'answered',
    spans,
  };
  const client = new QueryClient();
  client.setQueryData(['trace', trace.id], trace);
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Steps record={{ trace: trace.id, ms: 9, costs: [] }} />
    </QueryClientProvider>,
  );
  return /<td class="soft">(?<note>[^<]*)</u.exec(html)?.groups?.['note'];
}

describe('what a step of an answer says', () => {
  it.each(['all', 'meaning', 'words'] as const)('how the texts were found: by "%s"', (reason) => {
    expect(noteOn({ fields: { reason, count: 3 } })).toBe(foundBy[reason]);
  });

  it('that words had to do, and what went wrong with the search by meaning', () => {
    const fields = { reason: 'words', place: 'TypeError', count: 3 };
    const note = `${foundBy.words}, ${meaningFailed}, TypeError`;
    expect(noteOn({ ok: false, fields })).toBe(note);
  });

  it('what failed, with the model and how often it was asked', () => {
    const fields = { reason: 'TypeError', model: 'demo', calls: 2 };
    expect(noteOn({ name: 'write', ok: false, fields })).toBe(
      `demo, ×2, ${outcomes.failed}, TypeError`,
    );
    expect(noteOn({ name: 'write', fields: { model: 'demo', calls: 1 } })).toBe('demo');
  });
});

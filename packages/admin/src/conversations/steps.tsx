import type { DecisionRecord, ModelCost, Span, Trace } from '@website-assistant/core';
import { known } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { moneyOfNano, time } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Loaded } from '../parts/loaded.tsx';
import { isGone } from '../server/refusal.ts';
import { useTrace } from './conversations-data.ts';
import { inOrder } from './in-order.ts';

const WHOLE = 100;
/** So that even the shortest step can be seen. */
const THINNEST = 0.5;

/** What happened behind an answer, how long each step took, and what it cost. */
export function Steps({
  record,
}: {
  record: Pick<DecisionRecord, 'trace' | 'ms' | 'costs'>;
}): ReactNode {
  const trace = useTrace(record.trace);
  const hasNone = isGone(trace.error);
  return (
    <section>
      <h3>{words.conversations.steps}</h3>
      {hasNone ? (
        <p className="soft">{words.conversations.noTrace}</p>
      ) : (
        <Loaded query={trace}>{(steps) => <Timeline trace={steps} />}</Loaded>
      )}
      <p className="soft">
        {[time(record.ms), ...record.costs.map((cost) => costOf(cost))].join('. ')}
      </p>
    </section>
  );
}

function costOf({ model, usage, nanoUsd }: ModelCost): string {
  const tokens = usage.fresh + usage.cacheRead + usage.cacheWrite + usage.out;
  return `${model}: ${words.conversations.tokens(tokens)}, ${moneyOfNano(nanoUsd)}`;
}

function Timeline({ trace: { spans, ms } }: { trace: Trace }): ReactNode {
  return (
    <table className="steps">
      <tbody>
        {inOrder(spans).map(({ place, one: span }) => (
          <tr key={place} className={span.ok ? '' : 'bad'}>
            <th scope="row">{known(words.conversations.step, span.name) ?? span.name}</th>
            <td className="bar">
              <Bar span={span} ms={ms} />
            </td>
            <td className="end">{time(span.ms)}</td>
            <td className="soft">{noteOn(span)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Where the step begins in the whole request, and how much of it the step takes. */
function Bar({ span, ms }: { span: Span; ms: number }): ReactNode {
  const share = WHOLE / Math.max(1, ms);
  return (
    <svg viewBox={`0 0 ${WHOLE} 1`} preserveAspectRatio="none" aria-hidden="true">
      <rect
        x={Math.min(WHOLE - 1, span.at * share)}
        width={Math.min(WHOLE, Math.max(THINNEST, span.ms * share))}
        height="1"
      />
    </svg>
  );
}

function noteOn(span: Span): string {
  const { model, calls = 1, reason = '', place } = span.fields;
  const search = known(words.conversations.foundBy, reason);
  // Said in words too, because not everybody sees that the line is red.
  const wrong =
    search === undefined
      ? [words.conversations.outcomes.failed, reason]
      : [words.conversations.meaningFailed, place];
  return [model, calls > 1 ? `×${calls}` : '', search, ...(span.ok ? [] : wrong)]
    .filter((part) => part !== undefined && part !== '')
    .join(', ');
}

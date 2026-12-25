import type { Turn } from '@website-assistant/core';
import { type ReactNode, useEffect, useRef } from 'react';
import { day } from '../messages/format.ts';
import { Answer, Opinion, Result } from './result.tsx';
import { Why } from './why.tsx';

/** One question of a conversation, and what the visitor got. */
export function Question({
  site,
  turn: { question, answer, outcome, helpful, startedAt, record },
  isPointed,
  isOnly,
}: {
  site: string;
  turn: Turn;
  /** The address points at it. */
  isPointed: boolean;
  isOnly: boolean;
}): ReactNode {
  const here = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (isPointed) {
      heading.current?.focus({ preventScroll: true });
      here.current?.scrollIntoView({ block: 'start' });
    }
  }, [isPointed]);
  return (
    <article className="turn" ref={here}>
      <h2 ref={heading} tabIndex={-1}>
        {question}
      </h2>
      <div className="row">
        <Result outcome={outcome} />
        <Opinion helpful={helpful} />
        <span className="soft">{day(startedAt)}</span>
      </div>
      {outcome !== null && <Answer text={answer} outcome={outcome} />}
      {record && <Why site={site} record={record} startsOpen={isOnly || isPointed} />}
    </article>
  );
}

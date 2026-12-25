import type { Revision, TextState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { PublicState } from './text-state.tsx';

/** Every version that was saved. Pressing one compares it with what is on the screen. */
export function Versions({
  text,
  revisions,
  shown,
  onShow,
}: {
  text: TextState | null;
  revisions: Revision[];
  shown: number | null;
  onShow: (number: number | null) => void;
}): ReactNode {
  return (
    revisions.length > 0 && (
      <section>
        <h2>{words.texts.versions}</h2>
        <ol className="versions">
          {revisions.map(({ number, createdAt, author }) => (
            <li key={number}>
              <button
                type="button"
                aria-pressed={shown === number}
                onClick={() => onShow(shown === number ? null : number)}
              >
                <span>
                  {words.texts.version(number)}
                  {text?.published === number && <PublicState text={text} />}
                </span>
                <span className="soft">{`${day(createdAt)}, ${author}`}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    )
  );
}

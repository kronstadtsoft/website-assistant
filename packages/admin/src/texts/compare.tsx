import type { Draft, Revision } from '@website-assistant/core';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { useTalk } from '../parts/talk.ts';
import { useFocusBack } from '../parts/use-focus-back.ts';
import { diff } from './diff.ts';
import { isSame, wholeOf } from './draft-values.ts';

const TAGS = { same: 'span', added: 'ins', removed: 'del' } as const;

/** What changed between an earlier version and the text on the screen. */
export function Compare({
  old,
  draft,
  next,
  isDirty,
  onBack,
  onUse,
}: {
  old: Revision;
  draft: Draft;
  /** Gets the focus afterwards, when the button that opened this is gone. */
  next: RefObject<HTMLElement | null>;
  /** What is on the screen was not saved, so the other version would be the end of it. */
  isDirty: boolean;
  onBack: () => void;
  onUse: () => void;
}): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusBack(next);
  useEffect(() => {
    // This also scrolls to it. On a phone, the button that opened it is far below.
    heading.current?.focus();
  }, []);
  const isIdentical = isSame(old, draft);
  const { ask } = useTalk();
  async function take(): Promise<void> {
    const question = { text: words.texts.takeAsk, yes: words.texts.takeVersion, danger: true };
    if (!isDirty || (await ask(question))) {
      onUse();
    }
  }
  return (
    <section className="compare">
      <div className="row">
        <h2 ref={heading} tabIndex={-1}>
          {words.texts.compare(old.number)}
        </h2>
        <span className="grow" />
        <Button onPress={onBack}>{words.texts.back}</Button>
        {!isIdentical && (
          <Button
            onPress={() => {
              void take();
            }}
          >
            {words.texts.takeVersion}
          </Button>
        )}
      </div>
      {isIdentical ? (
        <p className="soft">{words.texts.same}</p>
      ) : (
        <p className="long">
          <Changes before={wholeOf(old)} after={wholeOf(draft)} />
        </p>
      )}
    </section>
  );
}

function Changes({ before, after }: { before: string; after: string }): ReactNode {
  return diff(before, after).map(({ kind, text, at }) => {
    const Tag = TAGS[kind];
    return <Tag key={at}>{text}</Tag>;
  });
}

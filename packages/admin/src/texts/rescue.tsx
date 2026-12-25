import type { Draft } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { CopyButton } from '../parts/copy-button.tsx';
import { Page } from '../parts/page.tsx';
import { wholeOf } from './draft-values.ts';

/** Somebody lost the right to write while they were writing. What they typed is nowhere else, so they can still take it. */
export function Rescue({ draft }: { draft: Draft }): ReactNode {
  const whole = wholeOf(draft);
  return (
    <Page
      title={words.texts.rescue}
      actions={
        <CopyButton kind="main" text={whole}>
          {words.texts.rescueCopy}
        </CopyButton>
      }
    >
      <article className="reading">
        <p>{words.texts.rescueBody}</p>
        <p className="long">{whole}</p>
      </article>
    </Page>
  );
}

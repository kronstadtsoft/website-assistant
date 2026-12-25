import type { Revision, TextState as Text } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Page } from '../parts/page.tsx';
import { Stopped } from '../sites/stopped.tsx';
import { TextState } from './text-state.tsx';

/** For somebody who may not change it. */
export function ReadText({ text, revisions }: { text: Text; revisions: Revision[] }): ReactNode {
  const shown = revisions.find(({ number }) => number === (text.published ?? text.latest));
  return (
    <Page title={shown?.title ?? text.title} actions={<TextState text={text} />}>
      <Stopped site={text.site} />
      {shown && (
        <article className="reading">
          <p className="long">{shown.body}</p>
          <p className="soft">
            {shown.url !== null && <a href={shown.url}>{shown.url}</a>}
            {shown.startsAt !== null && <span>{`${words.texts.from} ${day(shown.startsAt)}`}</span>}
            {shown.endsAt !== null && <span>{`${words.texts.until} ${day(shown.endsAt)}`}</span>}
            {shown.isExact && <span>{words.texts.exact}</span>}
          </p>
        </article>
      )}
    </Page>
  );
}

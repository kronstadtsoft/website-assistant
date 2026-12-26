import type { TurnView } from '@website-assistant/core';
import type { JSX } from 'preact';
import type { Messages } from '../messages/messages.ts';
import { Icon } from './icon.tsx';

type Source = TurnView['sources'][number];

export function Sources({
  sources,
  words,
}: {
  sources: Source[];
  words: Messages;
}): JSX.Element | null {
  if (sources.length === 0) {
    return null;
  }
  return (
    <div class="sources">
      <h3>{words.source(sources.length)}</h3>
      <ul>
        {sources.map((source) => (
          <li key={`${source.title} ${source.url}`}>
            <SourceLink source={source} newTab={words.newTab} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function SourceLink({
  source: { title, url },
  newTab,
}: {
  source: Source;
  newTab: string;
}): JSX.Element {
  if (url === null) {
    return (
      <span class="source">
        <Icon name="page" />
        <span>{title}</span>
      </span>
    );
  }
  return (
    <a class="source" href={url} target="_blank" rel="noreferrer">
      <Icon name="page" />
      <span>{title}</span>
      <Icon name="out" />
      <span class="hidden"> {newTab}</span>
    </a>
  );
}

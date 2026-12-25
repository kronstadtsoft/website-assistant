import { Link } from '@tanstack/react-router';
import type { Right } from '@website-assistant/core';
import { alertText } from '@website-assistant/core/alert-text';
import { PROVIDER_NAMES } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { locale, words } from '../messages/messages.ts';
import { useMay } from '../server/session.ts';
import type { ToDo } from './to-do.ts';

interface Way {
  to: '/ai' | '/sites/$site/settings' | '/sites/$site/texts/new' | '/sites/$site/website';
  right: Right;
  name: string;
}

const TO_AI: Way = { to: '/ai', right: 'settings', name: words.settings.addKey };
const TO_SETTINGS: Way = {
  to: '/sites/$site/settings',
  right: 'settings',
  name: words.overview.openSettings,
};
const WAYS: Record<ToDo['kind'], Way> = {
  'no key': TO_AI,
  'closed key': TO_AI,
  nothing: { to: '/sites/$site/website', right: 'knowledge', name: words.overview.addWebsite },
  'no texts': { to: '/sites/$site/texts/new', right: 'knowledge', name: words.overview.write },
  'website away': { to: '/sites/$site/website', right: 'read', name: words.overview.openWebsite },
  'no such model': TO_SETTINGS,
  'month cap': TO_SETTINGS,
  'day cap': TO_SETTINGS,
  'no contacts': TO_SETTINGS,
  'no address': TO_SETTINGS,
  'no questions': TO_SETTINGS,
};

/** Each thing that is missing, with the way to the page where it can be added. */
export function ToDoList({ site, all }: { site: string; all: ToDo[] }): ReactNode {
  if (all.length === 0) {
    return <p className="soft">{words.overview.nothingToDo}</p>;
  }
  return (
    <section>
      <h2>{words.overview.toDo}</h2>
      <ul className="rows">
        {all.map((one) => (
          <li key={sentenceFor(one)}>
            <span>{sentenceFor(one)}</span>
            <WayTo site={site} toDo={one} />
          </li>
        ))}
      </ul>
    </section>
  );
}

type Missing = Extract<ToDo, { kind: keyof typeof words.overview.missing }>;

/** There is nothing more to say about it than that. */
function isMissing(toDo: ToDo): toDo is Missing {
  return Object.hasOwn(words.overview.missing, toDo.kind);
}

function sentenceFor(toDo: ToDo): string {
  if (isMissing(toDo)) {
    return words.overview.missing[toDo.kind];
  }
  switch (toDo.kind) {
    case 'no key':
    case 'closed key': {
      return words.settings.keyProblems[toDo.kind](PROVIDER_NAMES[toDo.provider]);
    }
    case 'no such model': {
      return words.overview.noSuchModel(toDo.model);
    }
    case 'month cap':
    case 'day cap': {
      return alertText(locale, { kind: toDo.kind, detail: String(toDo.amount), at: Date.now() })
        .body;
    }
  }
}

/** Only for whoever may do it. Everybody else can still see what is missing, and tell somebody. */
function WayTo({ site, toDo }: { site: string; toDo: ToDo }): ReactNode {
  const { to, right, name } = WAYS[toDo.kind];
  const may = useMay(right);
  return (
    may && (
      <Link className="button" to={to} params={{ site }}>
        {name}
      </Link>
    )
  );
}

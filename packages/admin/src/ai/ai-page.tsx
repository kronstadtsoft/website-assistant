import type { ProviderInfo } from '@website-assistant/core';
import { PROVIDER_NAMES } from '@website-assistant/core/values';
import { type ReactNode, useState } from 'react';
import { Only } from '../frame/only.tsx';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { Button } from '../parts/button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { State } from '../parts/state.tsx';
import { useChange } from '../server/use-change.ts';
import { AI, type Ai, type NewKey, removeKey, useAi } from './ai-data.ts';
import { KeyDialog } from './key-dialog.tsx';

/** The accounts at the companies whose AI writes the answers. */
export function AiPage(): ReactNode {
  return (
    <Only right="settings">
      <Keys />
    </Only>
  );
}

function Keys(): ReactNode {
  const ai = useAi();
  const [open, setOpen] = useState<(Pick<NewKey, 'expected'> & { provider: ProviderInfo }) | null>(
    null,
  );
  return (
    <Page title={words.general.ai}>
      <p className="lead">{words.ai.body}</p>
      <Loaded query={ai}>
        {({ providers, keys }) => (
          <ul className="rows">
            {providers.map((provider) => (
              <Provider
                key={provider.id}
                provider={provider}
                stored={keys.find((key) => key.provider === provider.id)}
                onAdd={(expected) => setOpen({ provider, expected })}
              />
            ))}
          </ul>
        )}
      </Loaded>
      {open && (
        <KeyDialog
          provider={open.provider}
          expected={open.expected}
          onClose={() => setOpen(null)}
        />
      )}
    </Page>
  );
}

function KeyInUse({ stored: { ending, canBeOpened } }: { stored: Ai['keys'][number] }): ReactNode {
  return canBeOpened ? (
    <State tone="live">{words.ai.hasKey(ending)}</State>
  ) : (
    <State tone="bad">{words.ai.closed(ending)}</State>
  );
}

function Provider({
  provider: { id },
  stored,
  onAdd,
}: {
  provider: ProviderInfo;
  stored: Ai['keys'][number] | undefined;
  onAdd: (expected: NewKey['expected']) => void;
}): ReactNode {
  const name = PROVIDER_NAMES[id];
  const remove = useChange(removeKey, {
    shows: AI,
    done: words.ai.removed(name),
    otherwise: words.general.notDone,
  });
  return (
    <li>
      <span>
        <strong>{name}</strong> {stored && <KeyInUse stored={stored} />}
        <span className="soft">
          {stored
            ? words.ai.added(words.ai.regions[stored.region], stored.author, day(stored.addedAt))
            : words.ai.noKey}
        </span>
      </span>
      <span className="row">
        <Button about={name} onPress={() => onAdd(stored?.addedAt ?? null)}>
          {stored ? words.ai.replace : words.ai.add}
        </Button>
        {stored && (
          <AskButton
            kind="quiet"
            about={name}
            isBusy={remove.isPending}
            question={words.ai.removeAsk(name)}
            onYes={() => remove.mutate(stored)}
          >
            {words.ai.remove}
          </AskButton>
        )}
      </span>
    </li>
  );
}

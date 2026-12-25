import type { AiKey, KeyCheck, ProviderInfo } from '@website-assistant/core';
import { PROVIDER_NAMES } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { Field } from '../parts/field.tsx';
import { Form } from '../parts/form.tsx';
import { Select } from '../parts/select.tsx';
import { useTalk } from '../parts/talk.ts';
import { useDraft } from '../parts/use-draft.ts';
import { explain } from '../server/refusal.ts';
import { useReload } from '../server/use-reload.ts';
import { useSend } from '../server/use-send.ts';
import { AI, addKey, type NewKey } from './ai-data.ts';

const EMPTY: AiKey = { secret: '', region: 'world', workspace: null };
/** The provider would not accept these, so they were not stored. */
const NOT_STORED: ReadonlySet<KeyCheck> = new Set(['refused', 'needs a workspace']);

export function KeyDialog({
  provider,
  expected,
  onClose,
}: Pick<NewKey, 'expected'> & {
  provider: ProviderInfo;
  onClose: () => void;
}): ReactNode {
  const { say } = useTalk();
  const reload = useReload(AI);
  const add = useSend({
    mutationFn: addKey,
    onSuccess: async (check) => {
      if (!NOT_STORED.has(check)) {
        onClose();
        say(words.ai.checks[check]);
        await reload();
      }
    },
  });
  const [key, change] = useDraft(() => EMPTY, add.isPending);
  function wrong(): string | null {
    if (add.error) {
      return explain(add.error, words.ai.notStored);
    }
    return add.data && NOT_STORED.has(add.data) ? words.ai.checks[add.data] : null;
  }

  return (
    <Dialog
      title={words.ai.keyFor(PROVIDER_NAMES[provider.id])}
      isBusy={add.isPending}
      onClose={onClose}
    >
      <Form
        onSend={() => add.mutate({ provider: provider.id, key, expected })}
        isBusy={add.isPending}
        wrong={wrong()}
      >
        <p>{words.ai.where[provider.id]}</p>
        <KeyFields provider={provider} value={key} onChange={change} />
        <div>
          <Button kind="main" isBusy={add.isPending}>
            {words.ai.save}
          </Button>
        </div>
      </Form>
    </Dialog>
  );
}

function KeyFields({
  provider: { id, regions },
  value: { secret, region, workspace },
  onChange,
}: {
  provider: ProviderInfo;
  value: AiKey;
  onChange: (change: Partial<AiKey>) => void;
}): ReactNode {
  return (
    <>
      <Field
        label={words.ai.secret}
        type="password"
        autoComplete="off"
        value={secret}
        onChange={(next) => onChange({ secret: next })}
        startsHere
      />
      {regions.length > 1 && (
        <Select
          label={words.ai.region}
          value={region}
          options={regions.map((one) => ({ value: one, name: words.ai.regions[one] }))}
          onChange={(next) => onChange({ region: next })}
        />
      )}
      {id === 'anthropic' && (
        <Field
          label={words.ai.workspace}
          autoComplete="off"
          placeholder="wrkspc_"
          value={workspace ?? ''}
          onChange={(next) => onChange({ workspace: next.trim() || null })}
          optional
        />
      )}
    </>
  );
}

import { Link } from '@tanstack/react-router';
import { PROVIDER_NAMES } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { type Ai, type KeyProblem, keyProblems, useAi } from '../ai/ai-data.ts';
import { money } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Loaded } from '../parts/loaded.tsx';
import { Select } from '../parts/select.tsx';
import type { PartProps } from './part.ts';

const USES = ['writer', 'judge'] as const;

/** Which AI writes the answers, and which one checks them. */
export function ModelsPart({ form, onChange }: PartProps): ReactNode {
  const ai = useAi();
  return (
    <section className="part">
      <h2>{words.settings.models}</h2>
      <Loaded query={ai}>
        {(state) => (
          <>
            {USES.map((use) => (
              <Select
                key={use}
                label={words.settings.fields[use]}
                value={form[use]}
                options={optionsFor(state.models, form[use])}
                onChange={(id) => onChange({ [use]: id })}
              />
            ))}
            <p className="soft">{words.settings.prices}</p>
            {keyProblems(
              state,
              USES.map((use) => form[use]),
            ).map((problem) => (
              <MissingKey key={problem.provider} problem={problem} />
            ))}
          </>
        )}
      </Loaded>
    </section>
  );
}

/** A release can take a model away. The one that is chosen stays in the list until somebody chooses another. */
function optionsFor(models: Ai['models'], chosen: string): { value: string; name: string }[] {
  const options = models.map(({ id, name, price }) => ({
    value: id,
    name: `${name} (${money(price.in)} / ${money(price.out)})`,
  }));
  return options.some(({ value }) => value === chosen)
    ? options
    : [{ value: chosen, name: words.settings.noSuchModel(chosen) }, ...options];
}

function MissingKey({ problem: { kind, provider } }: { problem: KeyProblem }): ReactNode {
  return (
    <div className="notice">
      <p>{words.settings.keyProblems[kind](PROVIDER_NAMES[provider])}</p>
      <div>
        <Link className="button" to="/ai">
          {words.settings.addKey}
        </Link>
      </div>
    </div>
  );
}

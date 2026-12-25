import { useQuery } from '@tanstack/react-query';
import { MAX_SETTINGS } from '@website-assistant/core/values';
import { parseResponse } from 'hono/client';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Choice } from '../parts/choice.tsx';
import { CopyButton } from '../parts/copy-button.tsx';
import { Field } from '../parts/field.tsx';
import { GrowingText } from '../parts/growing-text.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { linesOf, originIn } from '../parts/typed.ts';
import { staff } from '../server/server.ts';
import type { PartProps } from './part.ts';

/** On which sites the assistant is, and how it looks there. */
export function PlacePart({ site, form, onChange }: PartProps & { site: string }): ReactNode {
  const { origins, color, side } = form;
  return (
    <section className="part">
      <h2>{words.settings.place}</h2>
      <GrowingText
        label={words.settings.fields.origins}
        rows={2}
        value={origins}
        wrong={wrongIn(origins)}
        onChange={(next) => onChange({ origins: next })}
        optional
      />
      <p className="soft">{words.settings.originsHelp}</p>
      <Code site={site} />
      <Field
        label={words.settings.fields.color}
        type="color"
        value={color}
        onChange={(next) => onChange({ color: next })}
      />
      <Choice
        label={words.settings.fields.side}
        value={side}
        options={[
          { value: 'left', name: words.settings.left },
          { value: 'right', name: words.settings.right },
        ]}
        onChange={(next) => onChange({ side: next })}
      />
    </section>
  );
}

function wrongIn(origins: string): string | null {
  const lines = linesOf(origins);
  const wrong = lines.find((line) => originIn(line) === null);
  if (wrong !== undefined) {
    return words.settings.badOrigin(wrong);
  }
  return lines.length > MAX_SETTINGS.origins
    ? words.settings.tooManyOrigins(MAX_SETTINGS.origins)
    : null;
}

/** What somebody pastes into the pages of the site. */
function Code({ site }: { site: string }): ReactNode {
  const installation = useQuery({
    queryKey: ['installation'],
    queryFn: async () => parseResponse(staff.installation.$get()),
    staleTime: Infinity,
  });
  return (
    <Loaded query={installation}>
      {({ chatOrigin }) => {
        const code = `<script async src="${chatOrigin}/embed/${site}.js"></script>`;
        return (
          <div className="code">
            <p>{words.settings.code}</p>
            <code>{code}</code>
            <div>
              <CopyButton text={code}>{words.settings.copyCode}</CopyButton>
            </div>
          </div>
        );
      }}
    </Loaded>
  );
}

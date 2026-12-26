import { CLASSES, MAX_LOOK } from '@website-assistant/core/look/choices';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { GrowingText } from '../parts/growing-text.tsx';
import { tooLong } from '../parts/too-long.ts';
import type { LookPartProps } from './look-part.ts';

const ROWS = 4;

/** For whatever has no field of its own. */
export function CssPart({ look: { css }, onChange }: LookPartProps): ReactNode {
  return (
    <section className="part css">
      <h2>{words.look.css}</h2>
      <GrowingText
        label={words.look.cssRules}
        help={words.look.cssHelp}
        rows={ROWS}
        value={css}
        wrong={tooLong(css, MAX_LOOK.css)}
        onChange={(next) => onChange({ css: next })}
        optional
      />
      <details>
        <summary>{words.look.cssNames}</summary>
        <dl>
          <dt>{words.look.parts.chat}</dt>
          <dd>
            <code>{written(CLASSES.chat)}</code>
          </dd>
          <dt>{words.look.parts.button}</dt>
          <dd>
            <code>{written(CLASSES.website)}</code>
          </dd>
        </dl>
      </details>
    </section>
  );
}

function written(names: readonly string[]): string {
  return names.map((name) => `.${name}`).join(' ');
}

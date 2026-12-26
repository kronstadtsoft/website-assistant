import { LOOK_SIZES } from '@website-assistant/core/look/choices';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Choice } from '../parts/choice.tsx';
import { Range } from '../parts/range.tsx';
import { Select } from '../parts/select.tsx';
import { type LookPartProps, optionsOf } from './look-part.ts';
import { PictureField } from './picture-field.tsx';

/** What `packages/embed` looks for on the pages of the site. */
const ATTRIBUTE = 'data-assistant-open';

/** What opens the chat, and the corner where it and the window are. */
export function ButtonPart({ look, onChange }: LookPartProps): ReactNode {
  const { button, side, offset } = look;
  const isOurs = button.shape !== 'none';
  return (
    <section className="part">
      <h2>{words.look.button}</h2>
      <Choice
        label={words.look.buttonShape}
        value={button.shape}
        options={optionsOf(words.look.shapes)}
        onChange={(shape) => onChange({ button: { ...button, shape } })}
      />
      {isOurs ? (
        <>
          <Select
            label={words.look.icon}
            value={button.icon}
            options={optionsOf(words.look.icons)}
            onChange={(icon) => onChange({ button: { ...button, icon } })}
          />
          <PictureField
            label={words.look.picture}
            value={button.picture}
            onChange={(picture) => onChange({ button: { ...button, picture } })}
          />
        </>
      ) : (
        <div className="code">
          <p>{words.look.ownButton}</p>
          <code>{ATTRIBUTE}</code>
        </div>
      )}
      <Select
        label={words.look.side}
        value={side}
        options={optionsOf(words.look.sides)}
        onChange={(next) => onChange({ side: next })}
      />
      <Range
        label={words.look.offsetX}
        limits={LOOK_SIZES.offset}
        value={offset.x}
        onChange={(next) => onChange({ offset: { ...offset, x: next } })}
      />
      <Range
        label={words.look.offsetY}
        limits={LOOK_SIZES.offset}
        value={offset.y}
        onChange={(next) => onChange({ offset: { ...offset, y: next } })}
      />
    </section>
  );
}

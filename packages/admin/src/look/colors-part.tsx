import { type Colors, contrast, darkOf, READABLE } from '@website-assistant/core/look/colors';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { ColorField } from '../parts/color-field.tsx';
import { Select } from '../parts/select.tsx';
import { type LookPartProps, optionsOf } from './look-part.ts';

const NAMES = ['accent', 'paper', 'ink'] as const;

export function ColorsPart({ look, onChange }: LookPartProps): ReactNode {
  const { mode, colors, dark } = look;
  return (
    <section className="part">
      <h2>{words.look.colors}</h2>
      <ColorFields colors={colors} onChange={(next) => onChange({ colors: next })} />
      <Select
        label={words.look.mode}
        value={mode}
        options={optionsOf(words.look.modes)}
        onChange={(next) => onChange({ mode: next })}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={dark !== null}
          onChange={({ target }) => onChange({ dark: target.checked ? darkOf(colors) : null })}
        />
        {words.look.ownDark}
      </label>
      {dark !== null && (
        <fieldset className="group">
          <legend>{words.look.dark}</legend>
          <ColorFields colors={dark} onChange={(next) => onChange({ dark: next })} />
        </fieldset>
      )}
    </section>
  );
}

function ColorFields({
  colors,
  onChange,
}: {
  colors: Colors;
  onChange: (colors: Colors) => void;
}): ReactNode {
  const isReadable = contrast(colors.paper, colors.ink) >= READABLE;
  return (
    <div className="colors">
      {NAMES.map((name) => (
        <ColorField
          key={name}
          label={words.look[name]}
          value={colors[name]}
          wrong={name === 'ink' && !isReadable ? words.look.tooClose : null}
          onChange={(next) => onChange({ ...colors, [name]: next })}
        />
      ))}
    </div>
  );
}

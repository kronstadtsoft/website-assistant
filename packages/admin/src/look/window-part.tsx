import { LOOK_SIZES } from '@website-assistant/core/look/choices';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Range } from '../parts/range.tsx';
import { Select } from '../parts/select.tsx';
import { type LookPartProps, optionsOf } from './look-part.ts';
import { PictureField } from './picture-field.tsx';

/** The window with the chat. */
export function WindowPart({ look, onChange }: LookPartProps): ReactNode {
  const { header, logo, logoDark, questions, corners, window } = look;
  return (
    <section className="part">
      <h2>{words.look.shape}</h2>
      <Select
        label={words.look.questions}
        value={questions}
        options={optionsOf(words.look.questionKinds)}
        onChange={(next) => onChange({ questions: next })}
      />
      <Select
        label={words.look.header}
        value={header}
        options={optionsOf(words.look.headers)}
        onChange={(next) => onChange({ header: next })}
      />
      <PictureField
        label={words.look.logo}
        value={logo}
        onChange={(next) => onChange({ logo: next, logoDark: next === null ? null : logoDark })}
      />
      {logo !== null && (
        <PictureField
          label={words.look.logoDark}
          value={logoDark}
          onDark
          onChange={(next) => onChange({ logoDark: next })}
        />
      )}
      <Range
        label={words.look.corners}
        limits={LOOK_SIZES.corners}
        value={corners}
        onChange={(next) => onChange({ corners: next })}
      />
      <Range
        label={words.look.width}
        limits={LOOK_SIZES.width}
        value={window.width}
        onChange={(width) => onChange({ window: { ...window, width } })}
      />
      <Range
        label={words.look.height}
        limits={LOOK_SIZES.height}
        value={window.height}
        onChange={(height) => onChange({ window: { ...window, height } })}
      />
    </section>
  );
}

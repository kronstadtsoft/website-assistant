import type { Look } from '@website-assistant/core';
import { LOOK_SIZES, MAX_LOOK } from '@website-assistant/core/look/choices';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Field } from '../parts/field.tsx';
import { FileButton } from '../parts/file-button.tsx';
import { Range } from '../parts/range.tsx';
import { Select } from '../parts/select.tsx';
import { useTalk } from '../parts/talk.ts';
import { tooLong } from '../parts/too-long.ts';
import { useSend } from '../server/use-send.ts';
import { addFile } from './look-data.ts';
import { type LookPartProps, optionsOf } from './look-part.ts';

const NAME = /^[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u;
/** What a name of a file has and a name of a font does not. */
const NO_NAME = /\.woff2$|[^\p{L}\p{N} _.-]/giu;

export function TextPart({ look, onChange }: LookPartProps): ReactNode {
  return (
    <section className="part">
      <h2>{words.look.text}</h2>
      <Select
        label={words.look.font}
        value={look.font}
        options={optionsOf(words.look.fonts)}
        onChange={(font) => onChange({ font })}
      />
      <OwnFont font={look.ownFont} onChange={(ownFont) => onChange({ ownFont })} />
      <Range
        label={words.look.textSize}
        limits={LOOK_SIZES.text}
        value={look.textSize}
        onChange={(textSize) => onChange({ textSize })}
      />
    </section>
  );
}

function OwnFont({
  font,
  onChange,
}: {
  font: Look['ownFont'];
  onChange: (font: Look['ownFont']) => void;
}): ReactNode {
  return (
    <>
      <FontFile
        label={words.look.ownFont}
        value={font?.regular ?? null}
        onAdd={({ id, isVariable }, file) => {
          const name = font?.name ?? file.replaceAll(NO_NAME, '').slice(0, MAX_LOOK.fontName);
          onChange({
            name,
            regular: id,
            isVariable,
            bold: isVariable ? null : (font?.bold ?? null),
          });
        }}
        onRemove={() => onChange(null)}
      />
      {font && (
        <>
          <Field
            label={words.look.fontName}
            value={font.name}
            wrong={
              NAME.test(font.name) ? tooLong(font.name, MAX_LOOK.fontName) : words.look.badFontName
            }
            onChange={(name) => onChange({ ...font, name })}
          />
          {!font.isVariable && (
            <FontFile
              label={words.look.boldFont}
              value={font.bold}
              onAdd={({ id }) => onChange({ ...font, bold: id })}
              onRemove={() => onChange({ ...font, bold: null })}
            />
          )}
        </>
      )}
    </>
  );
}

function FontFile({
  label,
  value,
  onAdd,
  onRemove,
}: {
  label: string;
  value: string | null;
  onAdd: (added: Awaited<ReturnType<typeof addFile>>, file: string) => void;
  onRemove: () => void;
}): ReactNode {
  const { failed } = useTalk();
  const { isPending, mutate } = useSend({
    mutationFn: async (file: File) => addFile(file),
    onSuccess: (added, { name }) => onAdd(added, name),
    onError: (error) =>
      failed(error, words.look.notAdded, {
        'not valid': words.look.badFont,
        'too large': words.look.badFont,
      }),
  });
  return (
    <div className="field file">
      <span>{label}</span>
      <div className="row">
        <FileButton accept=".woff2" about={label} isBusy={isPending} onFile={mutate}>
          {value === null ? words.look.add : words.look.replace}
        </FileButton>
        {value !== null && (
          <Button kind="quiet" about={label} isBusy={isPending} onPress={onRemove}>
            {words.look.remove}
          </Button>
        )}
      </div>
    </div>
  );
}

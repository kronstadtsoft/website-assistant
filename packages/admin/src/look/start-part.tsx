import type { Look, SiteState } from '@website-assistant/core';
import { darkOf, paletteOf } from '@website-assistant/core/look/colors';
import { startFrom } from '@website-assistant/core/look/ready-made';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { FileButton } from '../parts/file-button.tsx';
import { FilterSelect } from '../parts/filter-select.tsx';
import { saveFile } from '../parts/save-file.ts';
import { useTalk } from '../parts/talk.ts';
import { useSend } from '../server/use-send.ts';
import { packLook, unpackLook } from './look-data.ts';
import { type LookPartProps, optionsOf } from './look-part.ts';

/** The drawing of a look is smaller than the window by this much. */
const SMALLER = 4;
const LEFT = 6;
const QUESTION_X = 32;
const TALL = 8;
const LOW = 4;

/** A look does not have to be made from nothing, and one that is made can be used elsewhere. */
export function StartPart({
  site,
  others,
  look,
  onChange,
}: LookPartProps & { site: string; others: SiteState[] }): ReactNode {
  return (
    <section className="part">
      <h2>{words.look.start}</h2>
      <div className="samples">
        {optionsOf(words.look.readyMade).map(({ value, name }) => (
          <Sample key={value} name={name} look={startFrom(value, look)} onChoose={onChange} />
        ))}
      </div>
      <p className="soft">{words.look.startHelp}</p>
      <div className="row">
        {others.length > 0 && (
          <FilterSelect
            label={words.look.fromOther}
            all={words.look.fromOther}
            options={others.map(({ id, settings }) => ({ value: id, name: settings.name }))}
            value={undefined}
            onChange={(chosen) => {
              const other = others.find(({ id }) => id === chosen);
              if (other) {
                onChange(other.settings.look);
              }
            }}
          />
        )}
        <Files site={site} look={look} onChange={onChange} />
      </div>
    </section>
  );
}

function Files({ site, look, onChange }: LookPartProps & { site: string }): ReactNode {
  const { say, failed } = useTalk();
  const load = useSend({
    mutationFn: unpackLook,
    onSuccess: (loaded) => {
      if (loaded) {
        onChange(loaded);
      } else {
        say(words.look.badLook, 'bad');
      }
    },
    onError: (error) => failed(error, words.look.notTaken, { 'not valid': words.look.badLook }),
  });
  const download = useSend({
    mutationFn: packLook,
    onSuccess: (file) => saveFile(words.look.fileName(site), file),
    onError: (error) => failed(error, words.general.notDone),
  });
  return (
    <>
      <FileButton
        accept=".json,application/json"
        isBusy={load.isPending}
        onFile={(file) => load.mutate(file)}
      >
        {words.look.fromFile}
      </FileButton>
      <Button isBusy={download.isPending} onPress={() => download.mutate(look)}>
        {words.look.toFile}
      </Button>
    </>
  );
}

/** What it would make of the site's own colour. */
function Sample({
  name,
  look,
  onChoose,
}: {
  name: string;
  look: Look;
  onChoose: (look: Look) => void;
}): ReactNode {
  const { mode, colors, corners, header, questions } = look;
  const palette = paletteOf(mode === 'dark' ? darkOf(colors) : colors);
  const { accent, on, bright, paper, shade, soft } = palette;
  const round = corners / SMALLER;
  const isPlain = header === 'plain';
  const isBubble = questions !== 'headings';
  return (
    <button type="button" className="sample" onClick={() => onChoose(look)}>
      <svg viewBox="0 0 64 48" aria-hidden="true">
        <rect width="64" height="48" rx={round} fill={isPlain ? paper : accent} />
        {header === 'light' && <ellipse cx="14" cy="4" rx="22" ry="8" fill={bright} />}
        <rect x="6" y="4" width="22" height="3" fill={isPlain ? soft : on} />
        <rect y="11" width="64" height="37" rx={round} fill={paper} />
        <rect
          x={isBubble ? QUESTION_X : LEFT}
          y="16"
          width="26"
          height={isBubble ? TALL : LOW}
          rx={round}
          fill={isBubble ? accent : soft}
        />
        <rect x="6" y="28" width="38" height="13" rx={round} fill={shade} />
      </svg>
      {name}
    </button>
  );
}

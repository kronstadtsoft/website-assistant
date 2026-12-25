import type { Draft } from '@website-assistant/core';
import { type ReactNode, useId } from 'react';
import { words } from '../messages/messages.ts';
import { DATE_FIELDS, LAST_DATE } from './draft-values.ts';
import type { HalfDate } from './use-half-date.ts';

const LABELS = { startsAt: words.texts.from, endsAt: words.texts.until };

/** From when until when visitors get the text. Both are optional. */
export function Period({
  draft,
  dates,
  isWrong,
  onChange,
}: {
  draft: Draft;
  dates: HalfDate;
  /** The end is not after the start. */
  isWrong: boolean;
  onChange: (change: Partial<Draft>) => void;
}): ReactNode {
  const id = useId();
  const wrongField = dates.field ?? (isWrong ? 'endsAt' : null);
  return (
    <>
      <div className="row two" ref={dates.box}>
        {DATE_FIELDS.map((name) => (
          <div key={name} className="field">
            <label htmlFor={`${id}-${name}`}>{LABELS[name]}</label>
            <input
              id={`${id}-${name}`}
              type="datetime-local"
              name={name}
              max={LAST_DATE}
              value={dates.shown(name, draft[name])}
              aria-invalid={wrongField === name}
              aria-describedby={wrongField === name ? id : undefined}
              onBlur={() => dates.check()}
              onChange={(event) => onChange({ [name]: dates.type(name, event.target.value) })}
            />
          </div>
        ))}
      </div>
      {wrongField && (
        <p id={id} className="wrong">
          {dates.field ? words.texts.halfDate : words.texts.badEnd}
        </p>
      )}
    </>
  );
}

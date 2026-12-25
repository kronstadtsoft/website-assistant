import type { Draft } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Field } from '../parts/field.tsx';
import { GrowingText } from '../parts/growing-text.tsx';
import { mistakesIn } from './draft-values.ts';
import { Period } from './period.tsx';
import type { HalfDate } from './use-half-date.ts';

export function DraftForm({
  draft,
  dates,
  onChange,
}: {
  draft: Draft;
  dates: HalfDate;
  onChange: (change: Partial<Draft>) => void;
}): ReactNode {
  const { tooMany, badLink, badEnd } = mistakesIn(draft);
  return (
    <>
      <div className="big">
        <Field
          label={words.texts.title}
          value={draft.title}
          wrong={tooLong(tooMany.title)}
          onChange={(title) => onChange({ title })}
        />
      </div>
      <div className="big">
        <GrowingText
          label={words.texts.body}
          value={draft.body}
          wrong={tooLong(tooMany.body)}
          onChange={(body) => onChange({ body })}
        />
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={draft.isExact}
          onChange={({ target }) => onChange({ isExact: target.checked })}
        />
        {words.texts.exact}
      </label>
      <Field
        label={words.texts.link}
        type="url"
        placeholder="https://"
        value={draft.url ?? ''}
        wrong={badLink ? words.texts.badLink : null}
        onChange={(url) => onChange({ url: url.trim() || null })}
        optional
      />
      <Period draft={draft} dates={dates} isWrong={badEnd} onChange={onChange} />
    </>
  );
}

function tooLong(tooMany: number): string | null {
  return tooMany === 0 ? null : words.texts.tooLong(tooMany);
}

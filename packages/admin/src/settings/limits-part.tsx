import { MAX_SETTINGS } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Field } from '../parts/field.tsx';
import type { PartProps } from './part.ts';

const CENTS = 0.01;
const ALL = 100;

/** How much the answers may cost, and how long the conversations are kept. */
export function LimitsPart({ form, onChange }: PartProps): ReactNode {
  const { month, day, warnAt, retentionDays } = form;
  return (
    <section className="part">
      <h2>{words.settings.limits}</h2>
      <p className="soft">{words.settings.limitsHelp}</p>
      <div className="row two">
        <Field
          label={words.settings.fields.month}
          type="number"
          min={0}
          max={MAX_SETTINGS.capUsd}
          step={CENTS}
          value={month}
          onChange={(next) => onChange({ month: next })}
        />
        <Field
          label={words.settings.fields.day}
          type="number"
          min={0}
          max={MAX_SETTINGS.capUsd}
          step={CENTS}
          value={day}
          onChange={(next) => onChange({ day: next })}
        />
      </div>
      <Field
        label={words.settings.fields.warnAt}
        type="number"
        min={1}
        max={ALL}
        value={warnAt}
        onChange={(next) => onChange({ warnAt: next })}
      />
      <Field
        label={words.settings.fields.retentionDays}
        type="number"
        min={1}
        max={MAX_SETTINGS.retentionDays}
        value={retentionDays}
        onChange={(next) => onChange({ retentionDays: next })}
      />
      <p className="soft">{words.settings.retentionHelp}</p>
    </section>
  );
}

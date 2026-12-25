import { RHYTHMS } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Choice } from '../parts/choice.tsx';
import { Field } from '../parts/field.tsx';
import { GrowingText } from '../parts/growing-text.tsx';
import { isWrongAddress, rulesIn, type WebsiteForm } from './website-form.ts';

export function WebsiteFields({
  form,
  onChange,
}: {
  form: WebsiteForm;
  onChange: (change: Partial<WebsiteForm>) => void;
}): ReactNode {
  const { address, rhythm, leaveOut } = form;
  return (
    <>
      <Field
        label={words.website.address}
        autoComplete="off"
        value={address}
        wrong={isWrongAddress(address) ? words.website.badAddress : null}
        onChange={(next) => onChange({ address: next })}
        startsHere
      />
      <Choice
        label={words.website.rhythm}
        value={rhythm}
        options={RHYTHMS.map((value) => ({ value, name: words.website.rhythms[value] }))}
        onChange={(next) => onChange({ rhythm: next })}
      />
      <GrowingText
        label={words.website.leaveOut}
        help={words.website.leaveOutHelp}
        rows={2}
        value={leaveOut}
        wrong={rulesIn(form).wrong}
        onChange={(next) => onChange({ leaveOut: next })}
        optional
      />
    </>
  );
}

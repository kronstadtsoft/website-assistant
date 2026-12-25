import type { SiteSettings } from '@website-assistant/core';
import { MAX_SETTINGS } from '@website-assistant/core/values';
import { type ReactNode, useState } from 'react';
import { locale as ownLocale, words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Field } from '../parts/field.tsx';
import { Form } from '../parts/form.tsx';
import { LanguageSelect } from '../parts/language-select.tsx';
import { tooLong } from '../parts/too-long.ts';
import { originIn } from '../parts/typed.ts';
import { explain } from '../server/refusal.ts';
import { firstSettings, idFrom } from './first-settings.ts';
import { useNewSite } from './use-new-site.ts';

export function NewSiteForm({ models }: { models: SiteSettings['models'] }): ReactNode {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [locale, setLocale] = useState(ownLocale);
  const origin = originIn(address);
  const create = useNewSite();
  return (
    <div className="narrow">
      <Form
        onSend={() => {
          if (origin !== null) {
            const settings = firstSettings({ name: name.trim(), origin, locale, models });
            create.mutate({ id: idFrom(name), settings });
          }
        }}
        isBusy={create.isPending}
        wrong={
          create.error &&
          explain(create.error, words.newSite.notCreated, { taken: words.newSite.taken })
        }
      >
        <Field
          label={words.settings.fields.name}
          value={name}
          wrong={tooLong(name, MAX_SETTINGS.name)}
          onChange={setName}
        />
        <Field
          label={words.newSite.address}
          placeholder="www.example.com"
          autoComplete="off"
          value={address}
          wrong={
            address.trim() !== '' && origin === null ? words.settings.badOrigin(address) : null
          }
          onChange={setAddress}
        />
        <LanguageSelect label={words.settings.fields.locale} value={locale} onChange={setLocale} />
        <div>
          <Button kind="main" isBusy={create.isPending}>
            {words.newSite.create}
          </Button>
        </div>
      </Form>
    </div>
  );
}

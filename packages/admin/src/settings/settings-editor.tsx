import type { SiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Stopped } from '../sites/stopped.tsx';
import { AssistantPart } from './assistant-part.tsx';
import { ContactsPart } from './contacts-part.tsx';
import { LimitsPart } from './limits-part.tsx';
import { ModelsPart } from './models-part.tsx';
import { OtherActions } from './other-actions.tsx';
import { PlacePart } from './place-part.tsx';
import { SettingsFrame } from './settings-frame.tsx';
import { useSettingsForm } from './use-settings-form.ts';

/** The form, and then what is not part of it. */
export function SettingsEditor({ site }: { site: SiteState }): ReactNode {
  const editor = useSettingsForm(site);
  const { form, change } = editor;
  return (
    <>
      <SettingsFrame title={words.general.settings} editor={editor}>
        <Stopped site={site.id} />
        <AssistantPart form={form} onChange={change} />
        <PlacePart site={site.id} form={form} onChange={change} />
        <ContactsPart form={form} onChange={change} />
        <ModelsPart form={form} onChange={change} />
        <LimitsPart form={form} onChange={change} />
      </SettingsFrame>
      <OtherActions site={site} />
    </>
  );
}

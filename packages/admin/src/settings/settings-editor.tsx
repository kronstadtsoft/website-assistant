import type { SiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Page } from '../parts/page.tsx';
import { Stopped } from '../sites/stopped.tsx';
import { AssistantPart } from './assistant-part.tsx';
import { Clash } from './clash.tsx';
import { ContactsPart } from './contacts-part.tsx';
import { LimitsPart } from './limits-part.tsx';
import { ModelsPart } from './models-part.tsx';
import { OtherActions } from './other-actions.tsx';
import { PlacePart } from './place-part.tsx';
import { useSettingsForm } from './use-settings-form.ts';

/** One form with one button, because visitors get all of it at the same moment. Then what is not part of it. */
export function SettingsEditor({ site }: { site: SiteState }): ReactNode {
  const editor = useSettingsForm(site);
  const { form, change, isDirty, isBusy, clash, save, undo } = editor;
  const isBlocked = !isDirty || clash.length > 0;
  return (
    <>
      <form
        className="settings"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isBlocked && !isBusy) {
            save();
          }
        }}
      >
        <Page
          title={words.general.settings}
          actions={
            <>
              {isDirty && (
                <Button kind="quiet" isBusy={isBusy} onPress={undo}>
                  {words.settings.undo}
                </Button>
              )}
              <Button kind="main" disabled={isBlocked} isBusy={isBusy}>
                {words.settings.save}
              </Button>
            </>
          }
        >
          {clash.length > 0 && <Clash editor={editor} />}
          <Stopped site={site.id} />
          <AssistantPart form={form} onChange={change} />
          <PlacePart site={site.id} form={form} onChange={change} />
          <ContactsPart form={form} onChange={change} />
          <ModelsPart form={form} onChange={change} />
          <LimitsPart form={form} onChange={change} />
        </Page>
      </form>
      <OtherActions site={site} />
    </>
  );
}

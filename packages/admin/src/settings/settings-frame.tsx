import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Page } from '../parts/page.tsx';
import { Clash } from './clash.tsx';
import type { SettingsTyping } from './use-settings-form.ts';

/** A page with some of the settings. One button saves them, because visitors get all of it at the same moment. */
export function SettingsFrame({
  title,
  editor,
  children,
}: {
  title: string;
  editor: SettingsTyping;
  children: ReactNode;
}): ReactNode {
  const { isDirty, isBusy, clash, save, undo } = editor;
  const isBlocked = !isDirty || clash.length > 0;
  return (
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
        title={title}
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
        {children}
      </Page>
    </form>
  );
}

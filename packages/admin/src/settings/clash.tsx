import { known } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import type { SettingsTyping } from './use-settings-form.ts';

/** A colleague saved other values for fields that this person has changed too. */
export function Clash({
  editor: { clash, isBusy, saveMine, takeTheirs },
}: {
  editor: SettingsTyping;
}): ReactNode {
  const names = clash.map((name) => known(words.settings.fields, name) ?? name);
  return (
    <div className="notice" role="alert">
      <p>{words.settings.clash(names.join(', '))}</p>
      <div className="row">
        <Button isBusy={isBusy} onPress={saveMine}>
          {words.settings.saveMine}
        </Button>
        <Button isBusy={isBusy} onPress={takeTheirs}>
          {words.settings.takeTheirs}
        </Button>
      </div>
    </div>
  );
}

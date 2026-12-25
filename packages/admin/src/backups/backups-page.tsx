import type { ReactNode } from 'react';
import { Only } from '../frame/only.tsx';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Page } from '../parts/page.tsx';
import { useChange } from '../server/use-change.ts';
import { Backups } from './backups.tsx';
import { askForBackup, BACKUPS, useBackups } from './backups-data.ts';

export function BackupsPage(): ReactNode {
  return (
    <Only right="backups">
      <Page title={words.general.backups} actions={<Make />}>
        <Backups />
      </Page>
    </Only>
  );
}

function Make(): ReactNode {
  const { data: state } = useBackups();
  const make = useChange(askForBackup, {
    shows: BACKUPS,
    done: words.backups.asked,
    otherwise: words.backups.notMade,
  });
  const isPossible = state !== undefined && !state.making && state.restoring === null;
  return (
    <Button
      kind="main"
      disabled={!isPossible}
      isBusy={make.isPending}
      onPress={() => make.mutate()}
    >
      {words.backups.make}
    </Button>
  );
}

import { useQueryClient } from '@tanstack/react-query';
import type { BackupState } from '@website-assistant/core';
import { type ReactNode, useEffect, useRef } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { useChange } from '../server/use-change.ts';
import { BACKUPS, giveUpRestore, loadRestored, startRestore, useBackups } from './backups-data.ts';

/** Every backup there is, the newest first, and the way back to it. */
export function Backups(): ReactNode {
  const client = useQueryClient();
  const backups = useBackups();
  const isRestoring = backups.data !== undefined && backups.data.restoring !== null;
  const wasRestoring = useRef(isRestoring);
  useEffect(() => {
    if (wasRestoring.current && !isRestoring) {
      void loadRestored(client);
    }
    wasRestoring.current = isRestoring;
  }, [isRestoring, client]);
  return (
    <Loaded query={backups}>
      {({ complete, making, restoring }) => (
        <>
          {making && <output className="soft">{words.backups.making}</output>}
          {restoring && <Restoring restoring={restoring} backups={complete} />}
          {complete.length === 0 ? (
            <p className="soft">{words.backups.none}</p>
          ) : (
            <ul className="rows">
              {complete.map((backup) => (
                <Complete key={backup.name} backup={backup} canRestore={restoring === null} />
              ))}
            </ul>
          )}
        </>
      )}
    </Loaded>
  );
}

function Complete({
  backup: { name, at },
  canRestore,
}: {
  backup: BackupState['complete'][number];
  canRestore: boolean;
}): ReactNode {
  const restore = useChange(startRestore, {
    shows: BACKUPS,
    done: words.backups.started,
    otherwise: words.backups.notRestored,
    own: { taken: words.backups.refused },
  });
  return (
    <li>
      {day(at)}
      {canRestore && (
        <AskButton
          isBusy={restore.isPending}
          about={day(at)}
          question={words.backups.restoreAsk(day(at))}
          onYes={() => restore.mutate(name)}
        >
          {words.backups.restore}
        </AskButton>
      )}
    </li>
  );
}

/** The server goes on with it by itself, and keeps trying. Whoever does not want to wait can stop it. */
function Restoring({
  restoring: { id, name, loaded, pieces },
  backups,
}: {
  restoring: NonNullable<BackupState['restoring']>;
  backups: BackupState['complete'];
}): ReactNode {
  const giveUp = useChange(giveUpRestore, {
    shows: BACKUPS,
    done: words.backups.gaveUp,
    otherwise: words.backups.notGivenUp,
  });
  const backup = backups.find((one) => one.name === name);
  return (
    <section className="notice">
      <h2>{words.backups.restoring(backup ? day(backup.at) : name)}</h2>
      <p>{words.backups.progress(loaded, pieces)}</p>
      <AskButton
        isBusy={giveUp.isPending}
        question={words.backups.giveUpAsk}
        onYes={() => giveUp.mutate(id)}
      >
        {words.backups.giveUp}
      </AskButton>
    </section>
  );
}

import type { BackupState, Backups } from '../backup/backups.ts';
import type { AtWork } from './staff.ts';

export interface BackupDesk {
  state: () => Promise<BackupState>;
  /** The timer makes it within a few minutes. */
  request: () => Promise<void>;
  /** Works only while there is no site, text or chat yet. The timer carries it out. */
  restore: (name: string) => Promise<void>;
  /** The restore with this `id`. */
  giveUp: (id: string) => Promise<void>;
}

export function createBackupDesk(backups: Backups, { need, act }: AtWork): BackupDesk {
  return {
    async state() {
      need('backups');
      return backups.state();
    },
    request: async () => backups.request(act('backups')),
    restore: async (name) => backups.restore(act('backups'), name),
    giveUp: async (id) => backups.giveUp(act('backups'), id),
  };
}

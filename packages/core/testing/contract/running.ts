// What keeps an installation running, without anybody at the panel.
import { alertTests, choreTests } from './alerts.ts';
import { backupTests } from './backup.ts';
import type { Current } from './given.ts';
import { jobTests, restoreTests } from './jobs.ts';
import { traceTests } from './traces.ts';

export const RUNNING: Record<string, (current: Current) => void> = {
  backups: backupTests,
  'a restore': restoreTests,
  jobs: jobTests,
  alerts: alertTests,
  chores: choreTests,
  traces: traceTests,
};

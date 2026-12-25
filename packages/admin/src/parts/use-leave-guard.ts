import { useBlocker } from '@tanstack/react-router';
import { words } from '../messages/messages.ts';
import { useTalk } from './talk.ts';

/** Asks before somebody leaves a page with something on it that is not saved. */
export function useLeaveGuard(isDirty: boolean): void {
  const { ask } = useTalk();
  useBlocker({
    shouldBlockFn: async () =>
      isDirty && !(await ask({ text: words.general.leave, yes: words.general.leaveYes })),
    enableBeforeUnload: isDirty,
  });
}

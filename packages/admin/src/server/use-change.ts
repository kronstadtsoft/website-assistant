import type { QueryKey } from '@tanstack/react-query';
import { useTalk } from '../parts/talk.ts';
import type { Sentences } from './refusal.ts';
import { useReload } from './use-reload.ts';
import { type Sending, useSend } from './use-send.ts';

/** Changes something on the server, says so, and shows what is there now. Or says why it was not changed. */
export function useChange<Sent = void>(
  change: (sent: Sent) => Promise<void>,
  {
    shows,
    done,
    otherwise,
    own,
  }: {
    /** What to load again. */
    shows: QueryKey;
    /** What it says then. */
    done: string | ((sent: Sent) => string);
    otherwise: string;
    own?: Sentences;
  },
): Sending<void, Sent> {
  const { say, failed } = useTalk();
  const reload = useReload(shows);
  return useSend({
    mutationFn: change,
    onSuccess: async (_, sent) => {
      say(typeof done === 'string' ? done : done(sent));
      await reload();
    },
    onError: (error) => failed(error, otherwise, own),
  });
}

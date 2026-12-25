import { useReload } from '../server/use-reload.ts';
import { type Sending, useSend } from '../server/use-send.ts';
import { type Invitation, PEOPLE } from './people-data.ts';

/** Makes a link for somebody. It can be read only once, so it is here at once, and does not wait for the list. */
export function useNewLink<Sent>(
  make: (sent: Sent) => Promise<Invitation>,
  handlers: { onError?: (error: Error) => void } = {},
): Sending<Invitation, Sent> {
  const reload = useReload(PEOPLE);
  return useSend({
    mutationFn: make,
    onSuccess: () => {
      void reload();
    },
    ...handlers,
  });
}

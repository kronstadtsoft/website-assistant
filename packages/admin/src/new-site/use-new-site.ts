import { useNavigate } from '@tanstack/react-router';
import type { SiteState } from '@website-assistant/core';
import { words } from '../messages/messages.ts';
import { useTalk } from '../parts/talk.ts';
import { useReload } from '../server/use-reload.ts';
import { type Sending, useSend } from '../server/use-send.ts';
import { createSite, SITES } from '../sites/sites-data.ts';

type NewSite = Pick<SiteState, 'id' | 'settings'>;

/** Creates a site, and opens it. */
export function useNewSite(): Sending<void, NewSite> {
  const { say } = useTalk();
  const reload = useReload(SITES);
  const go = useNavigate();
  return useSend({
    mutationFn: createSite,
    onSuccess: async (_done, { id }) => {
      say(words.newSite.created);
      // A page of a site opens only when the site is known.
      await reload();
      await go({ to: '/sites/$site', params: { site: id } });
    },
  });
}

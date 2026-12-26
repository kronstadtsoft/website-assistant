import { useQueryClient } from '@tanstack/react-query';
import type { SiteState } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { useState } from 'react';
import { words } from '../messages/messages.ts';
import { useTalk } from '../parts/talk.ts';
import { useLeaveGuard } from '../parts/use-leave-guard.ts';
import { staff } from '../server/server.ts';
import { useReload } from '../server/use-reload.ts';
import { useSend } from '../server/use-send.ts';
import { loadSites, SITES } from '../sites/sites-data.ts';
import { formOf, type SettingsForm, settingsFrom } from './settings-form.ts';
import {
  afterSaving,
  afterTyping,
  clashIn,
  differences,
  shownOf,
  type Typing,
  withTheirs,
} from './typing.ts';

export interface SettingsTyping {
  /** What is on the screen. */
  form: SettingsForm;
  change: (change: Partial<SettingsForm>) => void;
  isDirty: boolean;
  isBusy: boolean;
  /** The names of the fields that a colleague has changed too. Nothing is saved until this person has decided. */
  clash: string[];
  save: () => void;
  /** Goes over what the colleague saved, knowingly. */
  saveMine: () => void;
  takeTheirs: () => void;
  /** Back to what is saved. */
  undo: () => void;
  /** How many times that was. As a key, it also empties what a field keeps for itself. */
  undone: number;
}

export function useSettingsForm(site: SiteState): SettingsTyping {
  const { say, failed } = useTalk();
  const client = useQueryClient();
  const reload = useReload(SITES);
  const latest = formOf(site.settings);
  const [typing, setTyping] = useState<Typing<SettingsForm>>({ base: latest, form: latest });
  const [undone, setUndone] = useState(0);
  const form = shownOf(typing, latest);
  const isDirty = differences(form, latest).length > 0;

  const { isPending, mutate } = useSend({
    /** Null when a colleague was faster. What they saved is on the page by then. */
    mutationFn: async (typed: Typing<SettingsForm>): Promise<SettingsForm | null> => {
      const sites = await loadSites(client);
      const now = sites.find(({ id }) => id === site.id) ?? site;
      const saved = formOf(now.settings);
      if (clashIn(typed, saved).length > 0) {
        return null;
      }
      const sent = shownOf(typed, saved);
      const json = { expected: now.decided, settings: settingsFrom(sent) };
      await parseResponse(staff.sites[':site'].settings.$put({ param: { site: site.id }, json }));
      return sent;
    },
    onSuccess: async (sent, typed) => {
      if (sent === null) {
        return;
      }
      say(site.version === null ? words.settings.saved : words.settings.savedLive);
      await reload();
      setTyping((now) => afterSaving(now, typed, sent));
    },
    onError(error) {
      const sites = client.getQueryData<SiteState[]>(SITES) ?? [];
      const isThere = sites.some(({ id }) => id === site.id);
      // Then it is something that its look uses.
      const own = isThere ? { 'not found': words.look.filesGone } : {};
      failed(error, words.settings.notSaved, own);
    },
  });
  useLeaveGuard(isDirty);

  return {
    form,
    change: (change) => setTyping((now) => afterTyping(now, latest, change)),
    isDirty,
    isBusy: isPending,
    clash: isPending ? [] : clashIn(typing, latest),
    save: () => mutate(typing),
    saveMine: () => mutate({ base: latest, form }),
    takeTheirs: () => setTyping(withTheirs(typing, latest)),
    undo() {
      setTyping({ base: latest, form: latest });
      setUndone(undone + 1);
    },
    undone,
  };
}

import type { WebsiteSettings } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { Button } from '../parts/button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { Form } from '../parts/form.tsx';
import { useTalk } from '../parts/talk.ts';
import { useDraft } from '../parts/use-draft.ts';
import { explain } from '../server/refusal.ts';
import { useReload } from '../server/use-reload.ts';
import { useSend } from '../server/use-send.ts';
import { type NewWebsite, saveWebsite, websiteOf } from './website-data.ts';
import { WebsiteFields } from './website-fields.tsx';
import { formOf, settingsFrom } from './website-form.ts';

/** What the assistant reads, and how often. */
export function WebsiteDialog({
  site,
  expected,
  settings,
  onAgain,
  onClose,
}: Omit<NewWebsite, 'settings'> & {
  /** As they were when this was opened. */
  settings: WebsiteSettings;
  /** Begins again with what a colleague saved in the meantime. Null when nobody did. */
  onAgain: (() => void) | null;
  onClose: () => void;
}): ReactNode {
  const { say } = useTalk();
  const reload = useReload(websiteOf(site));
  const save = useSend({
    mutationFn: saveWebsite,
    onSuccess: async (_, sent) => {
      onClose();
      say(sent.settings ? words.website.saved : words.website.stopped);
      await reload();
    },
  });
  const [form, change] = useDraft(() => formOf(settings), save.isPending);
  return (
    <Dialog title={words.website.changing} isBusy={save.isPending} onClose={onClose}>
      <Form
        onSend={() => save.mutate({ site, expected, settings: settingsFrom(form) })}
        isBusy={save.isPending}
        wrong={save.error && explain(save.error, words.website.notSaved)}
      >
        <WebsiteFields form={form} onChange={change} />
        {save.error && onAgain && (
          <div>
            <Button onPress={onAgain}>{words.website.showNow}</Button>
          </div>
        )}
        <div className="row">
          <Button kind="main" isBusy={save.isPending}>
            {words.website.save}
          </Button>
          <AskButton
            kind="quiet"
            isBusy={save.isPending}
            question={words.website.stopAsk}
            onYes={() => save.mutate({ site, expected, settings: null })}
          >
            {words.website.stop}
          </AskButton>
        </div>
      </Form>
    </Dialog>
  );
}

import type { SiteState } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { Field } from '../parts/field.tsx';
import { Form } from '../parts/form.tsx';
import { useChange } from '../server/use-change.ts';
import { deleteSite, SITES } from '../sites/sites-data.ts';

export function DeleteSite({ site }: { site: SiteState }): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button onPress={() => setIsOpen(true)}>{words.settings.deleteSite}</Button>
      {isOpen && <DeleteDialog site={site} onClose={() => setIsOpen(false)} />}
    </>
  );
}

/** Nothing brings it back, so whoever does this writes its name. The page goes together with the site. */
function DeleteDialog({ site, onClose }: { site: SiteState; onClose: () => void }): ReactNode {
  const { name } = site.settings;
  const [typed, setTyped] = useState('');
  const { mutate, isPending } = useChange(deleteSite, {
    shows: SITES,
    done: words.settings.deleted(name),
    otherwise: words.general.notDone,
  });
  const isNamed = typed.trim() === name;
  return (
    <Dialog title={words.settings.deleteTitle(name)} isBusy={isPending} onClose={onClose}>
      <p>{words.settings.deleteBody}</p>
      <Form
        isBusy={isPending}
        onSend={() => {
          if (isNamed) {
            mutate(site);
          }
        }}
      >
        <Field
          label={words.settings.deleteName(name)}
          autoComplete="off"
          startsHere
          value={typed}
          onChange={setTyped}
        />
        <div className="row">
          <Button kind="danger" disabled={!isNamed} isBusy={isPending}>
            {words.settings.deleteYes}
          </Button>
          <Button kind="quiet" isBusy={isPending} onPress={onClose}>
            {words.general.cancel}
          </Button>
        </div>
      </Form>
    </Dialog>
  );
}

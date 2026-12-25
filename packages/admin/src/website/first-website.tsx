import type { WebsiteState } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Field } from '../parts/field.tsx';
import { Form } from '../parts/form.tsx';
import { useChange } from '../server/use-change.ts';
import { saveWebsite, websiteOf } from './website-data.ts';
import { isWrongAddress, settingsFrom } from './website-form.ts';

/** The assistant reads no website yet. All that it needs is an address. */
export function FirstWebsite({
  site,
  website: { saved },
  guess,
}: {
  site: string;
  website: WebsiteState;
  /** Most often the site on which the assistant is. It can come a moment later. */
  guess: string;
}): ReactNode {
  const [typed, setTyped] = useState<string | null>(null);
  const address = typed ?? guess;
  const start = useChange(saveWebsite, {
    shows: websiteOf(site),
    done: words.website.soon,
    otherwise: words.website.notSaved,
  });
  return (
    <div className="narrow">
      <Form
        onSend={() => {
          const settings = settingsFrom({ address, rhythm: 'day', leaveOut: '' });
          start.mutate({ site, expected: saved, settings });
        }}
        isBusy={start.isPending}
      >
        <Field
          label={words.website.address}
          autoComplete="off"
          value={address}
          wrong={isWrongAddress(address) ? words.website.badAddress : null}
          onChange={setTyped}
        />
        <div>
          <Button kind="main" isBusy={start.isPending}>
            {words.website.start}
          </Button>
        </div>
      </Form>
    </div>
  );
}

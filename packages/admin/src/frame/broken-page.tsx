import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Page } from '../parts/page.tsx';

/** A mistake of ours, or a page that is no longer on the server because there is a newer panel. Both need a fresh start. */
export function BrokenPage(): ReactNode {
  return (
    <Page title={words.general.broken}>
      <div className="step">
        <p>{words.general.brokenBody}</p>
        <Button onPress={() => location.reload()}>{words.general.loadAgain}</Button>
      </div>
    </Page>
  );
}

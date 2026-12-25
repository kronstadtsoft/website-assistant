import type { UseQueryResult } from '@tanstack/react-query';
import type { PanelSession } from '@website-assistant/api';
import { type ReactNode, useState } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { Wrong } from '../parts/wrong.tsx';
import { explain, isSignedOut } from '../server/refusal.ts';
import type { Me } from '../server/session.ts';
import { NoAccess } from './outside.tsx';
import { SignIn } from './sign-in.tsx';

type CurrentSession = UseQueryResult<PanelSession>;

/** The session ended while somebody was working. What they typed waits under this. */
export function Again({
  company,
  session,
}: Pick<Me, 'company'> & { session: CurrentSession }): ReactNode {
  if (!company) {
    return (
      <Dialog title={words.signIn.title}>
        <SignIn />
      </Dialog>
    );
  }
  // The company still lets them in, but they are no longer on our list.
  const isRemoved = session.data?.person === null && !isSignedOut(session.error);
  return isRemoved ? (
    <Dialog title={words.signIn.company}>
      <NoAccess company={session.data?.company ?? company} />
    </Dialog>
  ) : (
    <Dialog title={words.signIn.title}>
      <AtCompany session={session} />
    </Dialog>
  );
}

/** A company signs its people in on a page of its own. It opens in another tab, so that this one keeps what they typed. */
function AtCompany({ session: { isFetching, refetch } }: { session: CurrentSession }): ReactNode {
  const [wrong, setWrong] = useState<string | null>(null);
  async function goOn(): Promise<void> {
    const { error } = await refetch();
    const isNotYet = isSignedOut(error);
    setWrong(
      isNotYet ? words.signIn.companyNotYet : error && explain(error, words.general.notDone),
    );
  }
  return (
    <div className="step">
      <p>{words.signIn.companyAgain}</p>
      <div className="row">
        <a className="button main" href="/" target="_blank" rel="noreferrer">
          {words.signIn.enter}
        </a>
        <Button
          isBusy={isFetching}
          onPress={() => {
            void goOn();
          }}
        >
          {words.signIn.companyDone}
        </Button>
      </div>
      <Wrong>{wrong}</Wrong>
    </div>
  );
}

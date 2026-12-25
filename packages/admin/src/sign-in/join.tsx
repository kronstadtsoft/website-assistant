import { useQuery } from '@tanstack/react-query';
import { parseResponse } from 'hono/client';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Wrong } from '../parts/wrong.tsx';
import { explain } from '../server/refusal.ts';
import { company as atCompany } from '../server/server.ts';
import type { Company } from '../server/session.ts';
import { useSend } from '../server/use-send.ts';
import { Door } from './door.tsx';
import { Opening } from './opening.tsx';
import { hasPasskeys, joinWithPasskey, nameOnLink, passkeyFailure } from './passkeys.ts';

/** Opens the panel from the beginning. The link that was used does not stay in the history of the browser. */
function enterPanel(): void {
  location.replace('/');
}

/** The first passkey of somebody who was invited, or one on another device of theirs. */
export function JoinWithPasskey({ token }: { token: string }): ReactNode {
  const link = useQuery({
    queryKey: ['link', token],
    queryFn: async () => nameOnLink(token),
    staleTime: Infinity,
  });
  const join = useSend({
    mutationFn: async () => joinWithPasskey(token),
    onSuccess: enterPanel,
  });
  if (link.data === undefined) {
    return <Opening query={link} />;
  }
  return (
    <Door title={words.welcome.hello(link.data)}>
      {hasPasskeys ? (
        <div className="step">
          <p>{words.welcome.passkeyBody}</p>
          <Button kind="main" isBusy={join.isPending} onPress={() => join.mutate()}>
            {words.welcome.makePasskey}
          </Button>
          <Wrong>
            {join.error &&
              explain(join.error, passkeyFailure(join.error), { wrong: words.welcome.badLinkBody })}
          </Wrong>
        </div>
      ) : (
        <p>{words.welcome.noSupport}</p>
      )}
    </Door>
  );
}

/** They have signed in at their company already. The link tells us that somebody let this address in here. */
export function JoinAtCompany({
  token,
  company: { email, signOutAt },
}: {
  token: string;
  company: Company;
}): ReactNode {
  const join = useSend({
    mutationFn: async () => parseResponse(atCompany.admit.$post({ json: { token } })),
    onSuccess: enterPanel,
  });
  return (
    <Door title={words.welcome.atCompany}>
      <div className="step">
        {email !== null && <p>{words.signIn.companyAs(email)}</p>}
        <Button kind="main" isBusy={join.isPending} onPress={() => join.mutate()}>
          {words.welcome.goOn}
        </Button>
        <Wrong>
          {join.error &&
            explain(join.error, words.general.notDone, { wrong: words.welcome.badLinkBody })}
        </Wrong>
        <a href={signOutAt}>{words.signIn.companyOut}</a>
      </div>
    </Door>
  );
}

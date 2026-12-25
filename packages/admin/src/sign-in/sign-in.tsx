import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Wrong } from '../parts/wrong.tsx';
import { explain } from '../server/refusal.ts';
import { sessionQuery } from '../server/session.ts';
import { useSend } from '../server/use-send.ts';
import { hasPasskeys, passkeyFailure, signInWithPasskey } from './passkeys.ts';

export function SignIn(): ReactNode {
  const client = useQueryClient();
  const enter = useSend({
    mutationFn: signInWithPasskey,
    onSuccess: async () => client.invalidateQueries({ queryKey: sessionQuery.queryKey }),
  });
  return (
    <div className="step">
      {hasPasskeys ? (
        <>
          <Button kind="main" isBusy={enter.isPending} onPress={() => enter.mutate()}>
            {words.signIn.passkey}
          </Button>
          <p className="soft">{words.signIn.passkeyHint}</p>
        </>
      ) : (
        <p>{words.signIn.noSupport}</p>
      )}
      <Wrong>
        {enter.error &&
          explain(enter.error, passkeyFailure(enter.error), { wrong: words.signIn.wrongPasskey })}
      </Wrong>
      <p className="soft">{words.signIn.noAccess}</p>
    </div>
  );
}

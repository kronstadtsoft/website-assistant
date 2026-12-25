import type { ReactNode } from 'react';
import { locale, speak, words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { LanguageSelect } from '../parts/language-select.tsx';
import { Page } from '../parts/page.tsx';
import { useTalk } from '../parts/talk.ts';
import { useMe } from '../server/session.ts';
import { useSend } from '../server/use-send.ts';
import { signOut } from './own-data.ts';
import { Passkeys } from './passkeys-section.tsx';

/** Somebody's own account: how they sign in, and their language. */
export function AccountPage(): ReactNode {
  const { person, company } = useMe();
  return (
    <Page
      title={person.name}
      actions={
        company ? (
          <a className="button" href={company.signOutAt}>
            {words.account.signOut}
          </a>
        ) : (
          <SignOut />
        )
      }
    >
      <p className="soft">{words.account.role(words.people.roles[person.role].toLowerCase())}</p>
      <Language />
      {!company && <Passkeys />}
    </Page>
  );
}

function SignOut(): ReactNode {
  const { failed } = useTalk();
  const leave = useSend({
    mutationFn: signOut,
    // Nothing that was on the screen may stay in the memory of this page.
    onSuccess: () => location.assign('/'),
    onError: (error) => failed(error, words.general.notDone),
  });
  return (
    <Button isBusy={leave.isPending} onPress={() => leave.mutate()}>
      {words.account.signOut}
    </Button>
  );
}

function Language(): ReactNode {
  return (
    <section className="part">
      <LanguageSelect label={words.account.language} value={locale} onChange={speak} />
    </section>
  );
}

import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import type { Company } from '../server/session.ts';
import { Door } from './door.tsx';
import { SignIn } from './sign-in.tsx';

/** For whoever is not signed in. A company lets its own people in before they get here, so those have no access. */
export function Outside({ company }: { company: Company | null }): ReactNode {
  return company ? (
    <Door title={words.signIn.company}>
      <NoAccess company={company} />
    </Door>
  ) : (
    <Door title={words.signIn.title}>
      <SignIn />
    </Door>
  );
}

/** Their company knows them, but nobody has added them here, or somebody has removed them. */
export function NoAccess({ company: { email, signOutAt } }: { company: Company }): ReactNode {
  return (
    <div className="step">
      {email !== null && <p>{words.signIn.companyAs(email)}</p>}
      <p>{words.signIn.companyBody}</p>
      <a className="button" href={signOutAt}>
        {words.signIn.companyOut}
      </a>
    </div>
  );
}

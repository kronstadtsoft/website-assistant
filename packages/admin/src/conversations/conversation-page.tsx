import { Navigate, useParams, useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { isClosed } from '../server/refusal.ts';
import { useMay } from '../server/session.ts';
import { Stopped } from '../sites/stopped.tsx';
import { useConversation } from './conversations-data.ts';
import { Download } from './download.tsx';
import { Question } from './question.tsx';
import { useRemoveConversation } from './use-remove-conversation.ts';

/** A whole conversation. The address may point at one question in it. */
export function ConversationPage(): ReactNode {
  const { site, id } = useParams({ from: '/panel/sites/$site/conversations/$id' });
  const pointed = useRouterState({ select: ({ location }) => location.hash });
  const conversation = useConversation(id);
  const mayRemove = useMay('conversations');
  const mayExport = useMay('exports');
  const found = isClosed(conversation.error) ? undefined : conversation.data?.conversation;
  if (found && found.site !== site) {
    // The address names another site than the one that has this conversation.
    const params = { site: found.site, id };
    return <Navigate to="/sites/$site/conversations/$id" params={params} hash={pointed} replace />;
  }
  return (
    <Page
      title={found ? day(found.startedAt) : words.conversations.one}
      actions={
        found && (
          <>
            {mayExport && <Download site={site} wanted={{ conversation: id }} />}
            {mayRemove && <Remove site={site} id={id} />}
          </>
        )
      }
    >
      <Stopped site={site} />
      <Loaded query={conversation}>
        {({ conversation: { expiresAt }, turns }) => (
          <>
            {turns.map((turn) => (
              <Question
                key={turn.id}
                site={site}
                turn={turn}
                isPointed={turn.id === pointed}
                isOnly={turns.length === 1}
              />
            ))}
            <p className="soft">{words.conversations.deletedOn(day(expiresAt))}</p>
          </>
        )}
      </Loaded>
    </Page>
  );
}

function Remove({ site, id }: { site: string; id: string }): ReactNode {
  const { isPending, remove } = useRemoveConversation(site, id);
  return (
    <AskButton
      kind="quiet"
      isBusy={isPending}
      question={words.conversations.removeAsk}
      onYes={remove}
    >
      {words.conversations.remove}
    </AskButton>
  );
}

import { Link, useParams, useSearch } from '@tanstack/react-router';
import type { ListedTurn } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Loaded } from '../parts/loaded.tsx';
import { More } from '../parts/more.tsx';
import { Page } from '../parts/page.tsx';
import { isClosed } from '../server/refusal.ts';
import { useMay } from '../server/session.ts';
import { Stopped } from '../sites/stopped.tsx';
import { useTurns, wantedBy } from './conversations-data.ts';
import { Download } from './download.tsx';
import { Filters } from './filters.tsx';
import { Opinion, Result } from './result.tsx';

/** What visitors asked, the newest first. */
export function ConversationsPage(): ReactNode {
  const { site } = useParams({ from: '/panel/sites/$site/conversations' });
  const filter = useSearch({ from: '/panel/sites/$site/conversations' });
  const turns = useTurns(site, filter);
  const mayExport = useMay('exports');
  const hasSome = !isClosed(turns.error) && turns.data?.pages[0]?.entries.length !== 0;
  const [isSettled, setIsSettled] = useState(true);
  return (
    <Page
      title={words.general.conversations}
      actions={
        mayExport &&
        hasSome && (
          <Download
            key={site}
            site={site}
            wanted={wantedBy(filter)}
            // The file has what the filters say, so the list must show that already.
            disabled={!isSettled || !turns.data || turns.isPlaceholderData}
          />
        )
      }
    >
      <Stopped site={site} />
      <Filters key={site} filter={filter} onSettled={setIsSettled} />
      <Loaded query={turns}>
        {({ pages }) => (
          <div className="list" aria-busy={turns.isPlaceholderData}>
            <Table site={site} turns={pages.flatMap(({ entries }) => entries)} />
            <More query={turns} />
          </div>
        )}
      </Loaded>
    </Page>
  );
}

function Table({ site, turns }: { site: string; turns: ListedTurn[] }): ReactNode {
  if (turns.length === 0) {
    return <p className="soft">{words.conversations.none}</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>{words.conversations.question}</th>
          <th>{words.conversations.outcome}</th>
          <th>{words.conversations.opinion}</th>
          <th className="end">{words.conversations.when}</th>
        </tr>
      </thead>
      <tbody>
        {turns.map(({ id, conversation, question, answer, outcome, helpful, startedAt }) => (
          <tr key={`${conversation} ${id}`}>
            <td>
              <Link
                to="/sites/$site/conversations/$id"
                params={{ site, id: conversation }}
                hash={id}
              >
                {question}
              </Link>
              {answer !== null && <span className="excerpt">{answer}</span>}
            </td>
            <td>
              <Result outcome={outcome} />
            </td>
            <td>
              <Opinion helpful={helpful} />
            </td>
            <td className="end soft">{day(startedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

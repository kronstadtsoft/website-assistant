import { useInfiniteQuery } from '@tanstack/react-query';
import type { AuditEntry } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import type { ReactNode } from 'react';
import { Only } from '../frame/only.tsx';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Loaded } from '../parts/loaded.tsx';
import { More } from '../parts/more.tsx';
import { Page } from '../parts/page.tsx';
import { PAGES, placeIn } from '../server/pages.ts';
import { HISTORY } from '../server/query-client.ts';
import { staff } from '../server/server.ts';

/** Who changed what in the panel, and when. */
export function HistoryPage(): ReactNode {
  return (
    <Only right="audit">
      <History />
    </Only>
  );
}

function History(): ReactNode {
  const history = useInfiniteQuery({
    ...PAGES,
    queryKey: HISTORY,
    queryFn: async ({ pageParam }) =>
      parseResponse(staff.audit.$get({ query: placeIn(pageParam) })),
  });
  return (
    <Page title={words.general.history}>
      <Loaded query={history}>
        {({ pages }) => (
          <>
            <Entries entries={pages.flatMap(({ entries }) => entries)} />
            <More query={history} />
          </>
        )}
      </Loaded>
      <p className="soft">{words.history.kept}</p>
    </Page>
  );
}

function Entries({ entries }: { entries: AuditEntry[] }): ReactNode {
  if (entries.length === 0) {
    return <p className="soft">{words.history.none}</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>{words.history.what}</th>
          <th className="end">{words.history.when}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map(({ id, at, person, action, target, detail }) => (
          <tr key={id}>
            <td>
              <strong>{person.name}</strong>{' '}
              {words.history.actions[action](target?.name ?? '', detail ?? '')}
            </td>
            <td className="end soft">{day(at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

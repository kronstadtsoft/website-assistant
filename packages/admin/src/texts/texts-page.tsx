import { Link, useParams } from '@tanstack/react-router';
import type { TextState as Text } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Loaded } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { useMay } from '../server/session.ts';
import { Stopped } from '../sites/stopped.tsx';
import { AllRestored } from './restored.tsx';
import { TextState } from './text-state.tsx';
import { useTexts } from './texts-data.ts';
import { TryOut } from './try-out.tsx';

/** Everything that the assistant of a site may answer from. */
export function TextsPage(): ReactNode {
  const { site } = useParams({ from: '/panel/sites/$site/texts' });
  const texts = useTexts(site);
  const mayWrite = useMay('knowledge');
  return (
    <Page
      title={words.general.texts}
      actions={
        mayWrite && (
          <>
            <TryOut key={site} site={site} instead={null} />
            <Link className="button main" to="/sites/$site/texts/new" params={{ site }}>
              {words.texts.newText}
            </Link>
          </>
        )
      }
    >
      <Stopped site={site} />
      <Loaded query={texts}>
        {(all) => (
          <>
            {mayWrite && <AllRestored site={site} texts={all} />}
            {all.length === 0 ? (
              <p className="soft">{words.texts.noTexts}</p>
            ) : (
              <Table texts={all} />
            )}
          </>
        )}
      </Loaded>
    </Page>
  );
}

function Table({ texts }: { texts: Text[] }): ReactNode {
  return (
    <table>
      <thead>
        <tr>
          <th>{words.texts.title}</th>
          <th>{words.texts.state}</th>
          <th className="end">{words.texts.changed}</th>
        </tr>
      </thead>
      <tbody>
        {texts.map((text) => (
          <tr key={text.id}>
            <td>
              <Link to="/sites/$site/texts/$id" params={{ site: text.site, id: text.id }}>
                {text.title}
              </Link>
            </td>
            <td>
              <TextState text={text} />
            </td>
            <td className="end soft">{day(text.updatedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import { Navigate, useParams, useSearch } from '@tanstack/react-router';
import type { WholeText } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { Stale, Waiting } from '../parts/loaded.tsx';
import { isClosed } from '../server/refusal.ts';
import { useMay } from '../server/session.ts';
import { Editor } from './editor.tsx';
import { ReadText } from './read-text.tsx';
import { useText } from './texts-data.ts';

/** One text: to write for whoever may, to read for everybody else. */
export function TextPage(): ReactNode {
  const { site, id } = useParams({ from: '/panel/sites/$site/texts/$id' });
  const { isNew = false } = useSearch({ from: '/panel/sites/$site/texts/$id' });
  const loaded = useText(id, isNew);
  const one = loaded.data ?? null;

  if (!isNew && (one === null || isClosed(loaded.error))) {
    return <Waiting query={loaded} />;
  }
  if (one !== null && one.text.site !== site) {
    // The address names another site than the one that has this text.
    return <Navigate to="/sites/$site/texts/$id" params={{ site: one.text.site, id }} replace />;
  }
  // The first save changes the address, but not this place in the page. So typing goes on without a break.
  return (
    <>
      <Stale query={loaded} />
      <WriteOrRead key={id} site={site} id={id} one={one} />
    </>
  );
}

function WriteOrRead({
  site,
  id,
  one,
}: {
  site: string;
  id: string;
  one: WholeText | null;
}): ReactNode {
  const mayWrite = useMay('knowledge');
  // Whoever loses the right to write keeps the editor, because what they typed is only there.
  const [hasEditor, setHasEditor] = useState(mayWrite);
  if (mayWrite && !hasEditor) {
    setHasEditor(true);
  }
  const reading = one ? (
    <ReadText text={one.text} revisions={one.revisions} />
  ) : (
    <Navigate to="/sites/$site/texts" params={{ site }} replace />
  );
  return hasEditor ? (
    <Editor
      site={site}
      id={id}
      text={one?.text ?? null}
      revisions={one?.revisions ?? []}
      mayWrite={mayWrite}
      otherwise={reading}
    />
  ) : (
    reading
  );
}

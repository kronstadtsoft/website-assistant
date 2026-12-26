import { useParams } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Only } from '../frame/only.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { useSites } from '../sites/sites-data.ts';
import { LookEditor } from './look-editor.tsx';

/** How the assistant looks on one site. */
export function LookPage(): ReactNode {
  const { site: id } = useParams({ from: '/panel/sites/$site/look' });
  const sites = useSites();
  return (
    <Only right="settings">
      <Loaded query={sites}>
        {(all) => {
          const site = all.find((one) => one.id === id);
          return (
            site && <LookEditor key={id} site={site} others={all.filter((one) => one !== site)} />
          );
        }}
      </Loaded>
    </Only>
  );
}

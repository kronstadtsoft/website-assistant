import { useParams } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Only } from '../frame/only.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { useSites } from '../sites/sites-data.ts';
import { SettingsEditor } from './settings-editor.tsx';

/** Everything that can be set for one site. */
export function SettingsPage(): ReactNode {
  const { site: id } = useParams({ from: '/panel/sites/$site/settings' });
  const sites = useSites();
  return (
    <Only right="settings">
      <Loaded query={sites}>
        {(all) => {
          const site = all.find((one) => one.id === id);
          return site && <SettingsEditor key={id} site={site} />;
        }}
      </Loaded>
    </Only>
  );
}

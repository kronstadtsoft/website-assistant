import { QueryClientProvider } from '@tanstack/react-query';
import { must } from '@website-assistant/core/must';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { type Invitation, PEOPLE } from '../src/people/people-data.ts';
import { useNewLink } from '../src/people/use-new-link.ts';
import { createQueryClient } from '../src/server/query-client.ts';

const INVITATION: Invitation = { id: 'ion', token: 'secret', until: 0 };

/** A dialog that makes a link as soon as it is drawn. */
function Dialog({ make }: { make: () => Promise<Invitation> }): ReactNode {
  const link = useNewLink<string>(make);
  link.mutate('ion');
  return null;
}

describe('a new link for somebody', () => {
  it('is shown at once, also while the list of people does not come', async () => {
    const client = createQueryClient();
    client.setQueryData(PEOPLE, []);
    const reload = vi.spyOn(client, 'invalidateQueries').mockReturnValue(new Promise(() => {}));
    renderToString(
      <QueryClientProvider client={client}>
        <Dialog make={async () => INVITATION} />
      </QueryClientProvider>,
    );
    const [made] = client.getMutationCache().getAll();
    await vi.waitFor(() => {
      expect(must(made).state).toMatchObject({ status: 'success', data: INVITATION });
    });
    expect(reload).toHaveBeenCalledWith({ queryKey: PEOPLE });
  });
});

import { type QueryKey, useQueryClient } from '@tanstack/react-query';

/** After a change: whatever was loaded under this name is old. */
export function useReload(queryKey: QueryKey): () => Promise<void> {
  const client = useQueryClient();
  return async () => client.invalidateQueries({ queryKey });
}

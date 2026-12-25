import path from 'node:path';
import { createTestHarness } from 'wrangler';

interface Bindings {
  vars?: Record<string, string>;
  send_email?: { name: string }[];
  d1_databases?: { binding: string; database_name: string; database_id: string }[];
}

/** Runs one Worker of `testing/workers`, sends it a request, and returns what it says. */
export async function askWorker(name: string, bindings: Bindings): Promise<unknown> {
  const config = {
    name,
    main: path.join(import.meta.dirname, `workers/${name}.ts`),
    compatibility_date: '2026-11-15',
    compatibility_flags: ['nodejs_compat'],
    ...bindings,
  };
  const workers = createTestHarness({ workers: [{ config }] });
  try {
    await workers.listen();
    const response = await workers.fetch('/');
    return await response.json();
  } finally {
    await workers.close();
  }
}

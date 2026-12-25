import { defineConfig } from 'vitest/config';

// Most of these tests run on real Workers, and some send them hundreds of requests. A slow computer needs its time.
export default defineConfig({
  test: { globalSetup: './test/global-setup.ts', testTimeout: 30_000 },
});

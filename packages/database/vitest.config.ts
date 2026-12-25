import { defineConfig } from 'vitest/config';

/** A PostgreSQL database in the test process takes a few seconds to start on a busy computer. */
const START = 60_000;

export default defineConfig({ test: { hookTimeout: START, testTimeout: START } });

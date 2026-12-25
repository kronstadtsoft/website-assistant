// Builds the panel into `dist`.
import react from '@vitejs/plugin-react';
import { build as vite } from 'vite';

/** A warning, before compression. The panel is about 400 KB, so whatever goes over this deserves a look. */
const LARGEST_FILE_KB = 450;

/** Always the small and fast React, also when the caller runs in a test, which would ask for the slow one. */
const PRODUCTION = 'production';

export async function build(): Promise<void> {
  await vite({
    root: import.meta.dirname,
    configFile: false,
    logLevel: 'warn',
    mode: PRODUCTION,
    define: { 'process.env.NODE_ENV': JSON.stringify(PRODUCTION) },
    plugins: [react()],
    oxc: { jsx: { development: false } },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'baseline-widely-available',
      chunkSizeWarningLimit: LARGEST_FILE_KB,
    },
  });
}

if (import.meta.main) {
  await build();
}

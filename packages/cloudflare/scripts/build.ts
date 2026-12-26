// Builds the chat page and the panel. The Workers serve them, so the local app and the tests need them first.
import { appendFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { build as buildPanel } from '../../admin/build.ts';
import { build as buildChatPage, buildPreview } from '../../embed/build.ts';

const PACKAGES = path.join(import.meta.dirname, '../..');
/** Cloudflare leaves out what is over this, and says so only in a warning. */
const MOST_RULES = 100;
/** Those in `public/_headers`: one for all addresses, one for the folder, and two for the preview. */
const OTHER_RULES = 4;

export async function build(): Promise<void> {
  await Promise.all([buildChatPage(), buildPanel()]);
  await buildPreview(path.join(PACKAGES, 'admin/dist'));
  await Promise.all(['embed', 'admin'].map(async (name) => letBrowsersKeepFiles(name)));
}

/**
 * The names of these files hold a hash of what is in them, so a browser can keep each for a year. A rule for the whole
 * folder would also count for a file that is not there. That happens while an upgrade spreads, and then a browser would
 * keep the wrong answer for a year.
 */
async function letBrowsersKeepFiles(name: string): Promise<void> {
  const built = path.join(PACKAGES, name, 'dist');
  const files = await readdir(path.join(built, 'assets'));
  if (files.length + OTHER_RULES > MOST_RULES) {
    throw new Error(`${name} has ${files.length} files, and Cloudflare takes ${MOST_RULES} rules`);
  }
  const rules = files.map(
    (file) => `
/assets/${file}
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
`,
  );
  await appendFile(path.join(built, '_headers'), rules.join(''));
}

if (import.meta.main) {
  await build();
}

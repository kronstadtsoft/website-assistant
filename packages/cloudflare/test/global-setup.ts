import { build } from '../scripts/build.ts';

/** The Workers serve the built pages, so they must be there first. */
export async function setup(): Promise<void> {
  await build();
}

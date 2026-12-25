// How much work something is, for the tests of what must stay quick for any input.
import process from 'node:process';

/** In milliseconds of the processor. A clock would also count what the computer does beside it. */
export async function workOf(act: () => unknown): Promise<number> {
  const before = process.threadCpuUsage();
  await act();
  const { user, system } = process.threadCpuUsage(before);
  return (user + system) / 1000;
}

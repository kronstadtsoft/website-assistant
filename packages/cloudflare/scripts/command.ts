// How the commands for operators end: with what to say, or with what to do about a problem.
import process from 'node:process';

/** A problem that the operator can solve. The text says how, so nothing else is shown. */
export class AdviceError extends Error {
  override name = 'AdviceError';
}

export async function runCommand(command: () => Promise<string>): Promise<void> {
  try {
    console.log(await command());
  } catch (error) {
    console.error(isAdvice(error) ? error.message : error);
    process.exitCode = 1;
  }
}

/** Also what Node says about an option that a command does not have. */
function isAdvice(error: unknown): error is Error {
  return (
    error instanceof AdviceError ||
    (error instanceof TypeError &&
      'code' in error &&
      String(error.code).startsWith('ERR_PARSE_ARGS'))
  );
}

const STOPS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

function goOn(): void {
  // The program that was stopped says so itself.
}

/**
 * For work that has to clean up. Ctrl+C stops the program that the work waits for, and with that the work. Without this,
 * it would stop this process too, before it has cleaned up.
 */
export async function toItsEnd<Result>(work: () => Promise<Result>): Promise<Result> {
  for (const stop of STOPS) {
    process.on(stop, goOn);
  }
  try {
    return await work();
  } finally {
    for (const stop of STOPS) {
      process.off(stop, goOn);
    }
  }
}

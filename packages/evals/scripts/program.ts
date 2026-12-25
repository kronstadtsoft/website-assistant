// A grader that is a program on this computer. It reads the prompt from its standard input and prints the reply, so
// that a subscription can be used and not only an API. What else it writes is not shown, because it could be a part of
// the prompt, and nobody should read the final questions.
import { spawn } from 'node:child_process';
import { text } from 'node:stream/consumers';
import type { Grader } from '../src/grade.ts';

/** The time that one reply may take, in milliseconds. */
const TIMEOUT = 1_200_000;

export function graderFrom(command: string): Grader {
  return async (prompt) => {
    const program = spawn(command, {
      shell: true,
      stdio: ['pipe', 'pipe', 'ignore'],
      timeout: TIMEOUT,
    });
    const { promise: ended, resolve, reject } = Promise.withResolvers<number | null>();
    program.on('error', reject);
    program.on('close', resolve);
    // A program that stops before it has read everything also says so with its code.
    program.stdin.on('error', () => {
      program.stdin.destroy();
    });
    program.stdin.end(prompt);
    const [said, code] = await Promise.all([text(program.stdout), ended]);
    if (code !== 0) {
      throw new Error(
        `${command} stopped with ${code ?? 'a signal'}. Run it by itself to see why.`,
      );
    }
    return said;
  };
}

import { describe, expect, it } from 'vitest';
import { failureOf } from '../../src/trace/failure.ts';

/** An error with this stack, as a browser or a Worker would make it. */
function errorWith(message: string, stack: string): Error {
  const error = new Error(message);
  error.stack = `Error: ${message}\n${stack}`;
  return error;
}

describe(failureOf, () => {
  it('names the functions, and leaves out those of the platform', () => {
    const stack = [
      '    at Session.send (cloudflare-internal:d1-api:192:24)',
      '    at async Object.write (file:///worker/index.js:10:5)',
      '    at async load (file:///worker/index.js:20:5)',
      '    at file:///worker/index.js:30:5',
    ].join('\n');
    expect(failureOf(errorWith('no', stack))).toStrictEqual({
      reason: 'Error',
      place: 'write/load',
    });
  });

  it('never repeats the text of the error, also when that looks like a stack', () => {
    const error = errorWith('x\n    at Secret (a.js:1:1)', '    at read (index.js:1:1)');
    expect(failureOf(error)).toStrictEqual({ reason: 'Error', place: 'read' });
  });

  it('knows the private methods of a class', () => {
    const stack = '    at Tracer.#add (index.js:1:1)\n    at new Shop (index.js:2:1)';
    expect(failureOf(errorWith('no', stack))).toStrictEqual({ reason: 'Error', place: 'add/Shop' });
  });

  it('says nothing about the place when it cannot tell where the text of the error ends', () => {
    const error = errorWith('a secret', '    at read (index.js:1:1)');
    error.message = 'something else';
    expect(failureOf(error)).toStrictEqual({ reason: 'Error' });
  });

  it('keeps a place as short as a trace takes it', () => {
    const stack = `    at ${'a'.repeat(60)} (index.js:1:1)\n    at ${'b'.repeat(60)} (index.js:2:1)`;
    expect(failureOf(errorWith('no', stack)).place).toHaveLength(80);
  });

  it('says little about something that is no error', () => {
    expect(failureOf('a secret')).toStrictEqual({ reason: 'unknown error' });
  });
});

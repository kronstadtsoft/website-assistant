// Every request of the panel ends, also when no answer comes. Nobody could leave a dialog that waits for one otherwise.

/** Longer than the server works on an answer (`ANSWER_TIME`), because a question can be tried in the panel too. */
const WITHIN = 60_000;

/** The server did not answer in time. */
export class NoAnswerError extends Error {
  /** It was asked to change something. Somebody has to look whether that has happened before they try again. */
  readonly mayBeDone: boolean;

  constructor(mayBeDone: boolean) {
    super('no answer in time');
    this.name = 'NoAnswerError';
    this.mayBeDone = mayBeDone;
  }
}

/** How the clients send. A request that is no GET changes something, unless it is `REPEATABLE`. */
export async function send(address: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  return inTime(address, init, init.method !== 'GET');
}

/** For a request that can simply be made again, although it is no GET. */
export const REPEATABLE = {
  fetch: async (address: RequestInfo | URL, init: RequestInit = {}): Promise<Response> =>
    inTime(address, init, false),
};

async function inTime(
  address: RequestInfo | URL,
  init: RequestInit,
  mayBeDone: boolean,
): Promise<Response> {
  const signal = AbortSignal.timeout(WITHIN);
  try {
    const response = await fetch(address, { ...init, signal });
    // Read here, because an answer can also stop in the middle.
    const body = await response.text();
    return new Response(body === '' ? null : body, response);
  } catch (error) {
    throw signal.aborted ? new NoAnswerError(mayBeDone) : error;
  }
}

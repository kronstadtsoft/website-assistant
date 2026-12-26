// Goes out for one website, and says when it is enough.
import { type Fetched, fetchText, type Wanted } from './fetching.ts';

/** For all requests together, so that a run of the timer never waits longer than it has the website for itself. */
const TOGETHER = 60_000;
/** Some platforms allow only 50 requests in one run. The pages need 35, and the rules of a second address up to 6. */
const MOST_REQUESTS = 9;
/** For one address. */
const MOST_MOVES = 5;

/** This computer. */
const LOCAL = /^(?:localhost|127(?:\.\d+){3}|0\.0\.0\.0|\[::1\])\.?$|\.(?:localhost|test)\.?$/u;

const FAILED: Fetched = { ok: false, problem: { state: 'failed' } };

/** Every request goes through here. */
export class Errand {
  readonly #fetch: typeof globalThis.fetch;
  readonly #isLocal: boolean;
  /** The time runs from the first request on. Often there is none, because the rules are known already. */
  #end: AbortSignal | null = null;
  #left = MOST_REQUESTS;

  /** `website` is an address of the website that it is for. */
  constructor(fetch: typeof globalThis.fetch, website: string) {
    this.#fetch = fetch;
    this.#isLocal = isLocal(website);
  }

  /** What is asked for now fails, whatever the website would say. */
  get isOver(): boolean {
    return this.#left === 0 || this.#end?.aborted === true;
  }

  /** A public website cannot send us to this computer. */
  async ask(url: string, wanted: Wanted): Promise<Fetched> {
    if (this.isOver || (isLocal(url) && !this.#isLocal)) {
      return FAILED;
    }
    this.#left -= 1;
    this.#end ??= AbortSignal.timeout(TOGETHER);
    return fetchText(this.#fetch, url, wanted, this.#end);
  }
}

export function isLocal(address: string): boolean {
  return LOCAL.test(new URL(address).hostname);
}

/** What stands at the end, when an address only leads to another one. */
export async function follow(
  url: string,
  ask: (url: string) => Promise<Fetched>,
): Promise<Fetched> {
  let address = url;
  for (let moves = 0; moves <= MOST_MOVES; moves += 1) {
    const fetched = await ask(address);
    if (fetched.ok || fetched.problem.state !== 'moved') {
      return fetched;
    }
    address = fetched.problem.to;
  }
  return FAILED;
}

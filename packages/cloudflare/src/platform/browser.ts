// Opens a page in a browser at Cloudflare (Browser Run), so that its scripts can write what visitors see.
import { bytesWithin, type OpenPage, READER_NAME } from '@website-assistant/website';
import { z } from 'zod';
import { inTime } from './in-time.ts';

const SECOND = 1000;
/** For the page itself. What it shows by then counts, because some never stop asking for something. */
const LOADING = 15_000;
/** For all tries, so that a run of the timer never waits longer than it has the website for itself. */
const TOGETHER = 60_000;
const TRIES = 3;
/** In seconds. A free account may open one page every ten seconds. */
const LONGEST_WAIT = 15;
const OK = 200;
const TOO_MANY = 429;
/** Of the whole answer. Two pages are read at the same time, and a Worker has 128 MB. */
const MOST_BYTES = 5_000_000;

/** What it needs of the binding. */
export interface BrowserRun {
  quickAction: (
    action: 'content',
    options: {
      url: string;
      userAgent: string;
      viewport: { width: number; height: number };
      rejectResourceTypes: ('image' | 'media' | 'font')[];
      gotoOptions: { waitUntil: 'networkidle0'; timeout: number };
      bestAttempt: boolean;
    },
  ) => Promise<Response>;
}

/** When a page was not ready in time, it does not say where that came from. */
const Shown = z.object({
  result: z.string(),
  meta: z.object({ status: z.literal(OK).optional(), finalUrl: z.url().optional() }),
});

type Pause = (ms: number) => Promise<unknown>;

export function openPageWith(browser: BrowserRun, pause: Pause): OpenPage {
  return async (url) => {
    const bytes = await inTime(TOGETHER, async (signal) => {
      const { body } = await askInTurn(browser, url, { pause, signal });
      return bytesWithin(body, MOST_BYTES);
    });
    const answer: unknown = JSON.parse(new TextDecoder().decode(bytes ?? undefined));
    const { result, meta } = Shown.parse(answer);
    return { html: result, url: meta.finalUrl ?? null };
  };
}

/** Waits for its turn when the browser says for how long. */
async function askInTurn(
  browser: BrowserRun,
  url: string,
  { pause, signal }: { pause: Pause; signal: AbortSignal },
): Promise<Response> {
  let answer = await ask(browser, url);
  for (let tries = 1; tries < TRIES && answer.status === TOO_MANY; tries += 1) {
    const wait = Number(answer.headers.get('retry-after') ?? 0);
    if (wait <= 0 || wait > LONGEST_WAIT) {
      break;
    }
    await pause(wait * SECOND);
    signal.throwIfAborted();
    answer = await ask(browser, url);
  }
  return answer;
}

async function ask(browser: BrowserRun, url: string): Promise<Response> {
  return browser.quickAction('content', {
    url,
    userAgent: `Mozilla/5.0 (compatible; ${READER_NAME}/1.0)`,
    // Many pages load a long list only as far as the screen shows it.
    viewport: { width: 1280, height: 10_000 },
    rejectResourceTypes: ['image', 'media', 'font'],
    gotoOptions: { waitUntil: 'networkidle0', timeout: LOADING },
    bestAttempt: true,
  });
}

// Opens a page in a browser at Cloudflare (Browser Run), so that its scripts can write what visitors see.
import { type OpenPage, READER_NAME } from '@website-assistant/website';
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
const BROKEN = 500;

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

const Shown = z.object({
  result: z.string(),
  meta: z.object({ status: z.literal(OK), finalUrl: z.string().optional() }),
});

type Pause = (ms: number) => Promise<unknown>;

export function openPageWith(browser: BrowserRun, pause: Pause): OpenPage {
  return async (url) => {
    const answer = await askInTurn(browser, url, pause).catch(() => null);
    if (!answer || answer.status === TOO_MANY || answer.status >= BROKEN) {
      return { state: 'busy' };
    }
    const shown = Shown.safeParse(await answer.json().catch(() => null));
    if (!shown.success) {
      return { state: 'unable' };
    }
    const { result, meta } = shown.data;
    return { state: 'open', url: meta.finalUrl ?? url, html: result };
  };
}

/** Waits for its turn when the browser says for how long. */
async function askInTurn(browser: BrowserRun, url: string, pause: Pause): Promise<Response> {
  return inTime(TOGETHER, async (signal) => {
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
  });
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

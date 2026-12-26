import { afterEach, describe, expect, it, vi } from 'vitest';
import { type BrowserRun, openPageWith } from '../src/platform/browser.ts';

type Act = BrowserRun['quickAction'];

const URL = 'https://example.com/meniu';

const FOUND = { status: 200, title: '' };

/** What Cloudflare says of a page that the website gave. */
function shown(meta: object): Response {
  return Response.json({ success: true, result: '<p>Pizza</p>', meta });
}

function refused(status: number, headers: Record<string, string> = {}): Response {
  return Response.json({ success: false, errors: [{ message: 'no' }] }, { status, headers });
}

/** The browser gives these answers in turn. Nobody really waits. */
function browserOf(...answers: Response[]): {
  open: ReturnType<typeof openPageWith>;
  act: ReturnType<typeof vi.fn<Act>>;
  waited: number[];
} {
  const act = vi.fn<Act>();
  for (const answer of answers) {
    act.mockResolvedValueOnce(answer);
  }
  const waited: number[] = [];
  const open = openPageWith({ quickAction: act }, async (ms) => {
    waited.push(ms);
  });
  return { open, act, waited };
}

describe(openPageWith, () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives what the page shows, and says who asks', async () => {
    const { act, open } = browserOf(shown(FOUND));
    expect(await open(URL)).toStrictEqual({ url: null, html: '<p>Pizza</p>' });
    expect(act.mock.calls[0]?.[1]).toMatchObject({
      url: URL,
      userAgent: 'Mozilla/5.0 (compatible; WebsiteAssistant/1.0)',
    });
  });

  it('says where the page was in the end', async () => {
    const finalUrl = 'https://example.com/acasa';
    const { open } = browserOf(shown({ ...FOUND, finalUrl }));
    expect(await open(URL)).toMatchObject({ url: finalUrl });
  });

  it('waits when it is asked to, and tries again', async () => {
    const { open, waited } = browserOf(refused(429, { 'retry-after': '10' }), shown(FOUND));
    expect(await open(URL)).toMatchObject({ html: '<p>Pizza</p>' });
    expect(waited).toStrictEqual([10_000]);
  });

  it.each([
    ['its time for today is over', [refused(429)]],
    ['it asks to wait too long', [refused(429, { 'retry-after': '3600' })]],
    ['it is always busy', Array.from({ length: 9 }, () => refused(429, { 'retry-after': '10' }))],
    ['it is broken', [refused(503)]],
    ['the page breaks it', [refused(422)]],
    ['the website turns it away', [shown({ status: 403, title: 'Access denied' })]],
    ['the answer is something else', [new Response('hello')]],
    ['the page is far too large', [shown({ ...FOUND, title: 'a'.repeat(5_000_000) })]],
  ])('cannot open a page when %s', async (_, answers) => {
    await expect(browserOf(...answers).open(URL)).rejects.toThrow(Error);
  });

  it('cannot open a page when Cloudflare does not answer at all', async () => {
    const quickAction = vi.fn<Act>().mockRejectedValue(new Error('no connection'));
    await expect(openPageWith({ quickAction }, vi.fn())(URL)).rejects.toThrow('no connection');
  });

  it('gives up after a minute, and does not ask again then', async () => {
    vi.useFakeTimers();
    const slow = Promise.withResolvers<Response>();
    const quickAction = vi.fn<Act>().mockReturnValue(slow.promise);
    const opening = openPageWith({ quickAction }, vi.fn())(URL);
    await Promise.all([
      expect(opening).rejects.toThrow('too slow'),
      vi.advanceTimersByTimeAsync(60_000),
    ]);
    slow.resolve(refused(429, { 'retry-after': '1' }));
    await vi.runAllTimersAsync();
    expect(quickAction).toHaveBeenCalledOnce();
  });
});

// What each Worker shows to the outside, and what the timer does.
import type { Browser } from '@website-assistant/identity/testing/browser';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { publishDemo, readDemo } from '../local/demo.ts';
import { r2 } from '../src/platform/r2.ts';
import { type Installation, settings, startInstallation } from '../testing/installation.ts';
import { openChat } from '../testing/visitor.ts';

const EVERY_MINUTE = '* * * * *';
const EVERY_TWO_MINUTES = '*/2 * * * *';
const EVERY_FIVE_MINUTES = '*/5 * * * *';
const EVERY_HOUR = '7 * * * *';
const EVERY_NIGHT = '23 2 * * *';

describe('the Workers of an installation', () => {
  let place: Installation;
  let owner: Browser;

  beforeAll(async () => {
    place = await startInstallation();
    owner = await place.newOwner('ana');
    await publishDemo(owner, await readDemo());
  }, 60_000);

  afterAll(async () => place.close());

  describe('for visitors', () => {
    it('says whether it works', async () => {
      expect(await place.chat('GET', '/health')).toMatchObject({ status: 200, json: { ok: true } });
    });

    it('gives the script for the site, with its settings', async () => {
      const { headers, text } = await place.chat('GET', '/embed/demo.js');
      expect(headers.get('content-type')).toContain('text/javascript');
      expect(text).toContain('"name":"Atelierul Lin"');
      expect(text).toContain('attachShadow');
    });

    it('gives the chat page with its files, only for the sites on the list', async () => {
      const { headers, text } = await place.chat('GET', '/c/demo');
      expect(headers.get('content-security-policy')).toContain(
        'frame-ancestors http://localhost:4400',
      );
      const files = [...text.matchAll(/"(?<path>\/assets\/[^"]+)"/gu)].map(([, path]) => path);
      const answers = await Promise.all(files.map(async (path = '') => place.chat('GET', path)));
      expect(answers.map(({ status }) => status)).toStrictEqual([200, 200]);
      const kept = answers.map((answer) => answer.headers.get('cache-control'));
      expect(kept).toStrictEqual(kept.map(() => 'public, max-age=31536000, immutable'));
    });

    it('lets nobody keep the answer for a file that is not there', async () => {
      const { status, headers } = await place.chat('GET', '/assets/none.js');
      expect(status).toBe(404);
      expect(headers.get('cache-control')).toBeNull();
    });

    it('has nothing of the panel', async () => {
      const paths = ['/api/session', '/api/people', '/api/auth/own/passkeys', '/welcome', '/'];
      const answers = await Promise.all(paths.map(async (path) => place.chat('GET', path)));
      expect(answers.map(({ status }) => status)).toStrictEqual([410, 410, 404, 404, 404]);
    });
  });

  describe('for staff', () => {
    it('says whether it works', async () => {
      const answer = await place.panel(new Request('http://localhost/health'));
      expect(answer.status).toBe(200);
      expect(await answer.json()).toStrictEqual({ ok: true });
    });

    it('gives the panel, whose files a browser can keep, as far as they are there', async () => {
      const page = await panelFile('/people');
      expect(page.headers.get('cache-control')).toBe('no-cache, no-transform');
      expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
      const text = await page.text();
      const files = Array.from(text.matchAll(/"(?<path>\/assets\/[^"]+)"/gu), ([, path]) => path);
      const answers = await Promise.all(
        [...files, '/assets/none.js'].map(async (path = '') => panelFile(path)),
      );
      expect(answers.map(({ headers }) => headers.get('cache-control'))).toStrictEqual([
        'public, max-age=31536000, immutable',
        'public, max-age=31536000, immutable',
        'no-cache, no-transform',
      ]);
    });

    it('nobody gets in without signing in', async () => {
      const { panel } = place.browser();
      expect((await panel.sites.$get()).status).toBe(401);
      const session = await panel.session.$get();
      expect(await session.json()).toMatchObject({ person: null });
    });

    it('an owner gets in', async () => {
      expect((await owner.panel.sites.$get()).status).toBe(200);
    });
  });

  describe('by themselves', () => {
    it.each([EVERY_MINUTE, EVERY_TWO_MINUTES, EVERY_FIVE_MINUTES, EVERY_HOUR, EVERY_NIGHT])(
      'do what is set for %s',
      async (cron) => {
        expect(await place.timer(cron)).toMatchObject({ outcome: 'ok' });
      },
    );

    it('say whether they still do it', async () => {
      const answer = await place.panel(new Request('http://localhost/health/chores'));
      expect(await answer.json()).toStrictEqual({ ok: true, late: [] });
    });

    it('do not know what to do at another time, and leave a trace of it', async () => {
      expect(await place.timer('1 1 1 1 1')).toMatchObject({ outcome: 'exception' });
      await expect.poll(async () => failuresIn(place)).toContain('timer: no chore at this time');
    });

    it('make a backup every night, in the minutes that follow', async () => {
      await place.timer(EVERY_MINUTE);
      const before = await countBackups();
      await place.timer(EVERY_NIGHT);
      expect(await countBackups()).toBe(before);
      await place.timer(EVERY_MINUTE);
      expect(await countBackups()).toBe(before + 1);
    });

    it('delete chats that are too old every hour', async () => {
      const visitor = await openChat(place);
      await visitor.ask('Bună!');
      expect(await countTurns()).toBe(1);
      await place.data.DB.prepare('update conversation set expires_at = 1').run();
      await place.timer(EVERY_HOUR);
      expect(await countTurns()).toBe(0);
    });
  });

  it('files are replaced, listed in order whatever their number, and deleted', async () => {
    const files = r2(place.data.BACKUPS);
    const names = Array.from({ length: 1005 }, (_, index) => `many/${fiveDigits(index)}`);
    for (let start = 0; start < names.length; start += 50) {
      const some = names.slice(start, start + 50);
      await Promise.all(some.map(async (name) => files.write(name, new Uint8Array([1, 2]))));
    }
    await files.write('many/00000', new Uint8Array([3]));
    expect(await files.read('many/00000')).toStrictEqual(new Uint8Array([3]));
    expect(await files.read('many/none')).toBeNull();

    expect(await files.list('many/')).toStrictEqual(names);
    const first = await files.list('many/', { before: 'many/00002' });
    expect(first).toStrictEqual(['many/00000', 'many/00001']);

    await files.remove(names);
    expect(await files.list('many/')).toStrictEqual([]);
  }, 30_000);

  async function panelFile(path: string): Promise<Response> {
    return place.panel(new Request(`http://localhost${path}`));
  }

  async function countBackups(): Promise<number> {
    const answer = await owner.panel.backups.$get();
    const { complete } = await answer.json();
    return complete.length;
  }

  async function countTurns(): Promise<number> {
    const param = { site: 'demo' };
    const answer = await owner.panel.sites[':site'].turns.$get({ param, query: {} });
    const { entries } = await answer.json();
    return entries.length;
  }
});

describe('the settings of an installation', () => {
  const { chat, admin } = settings();
  const ACCESS = { ACCESS_TEAM: 'https://company.example/', ACCESS_AUDIENCE: 'panel' };
  let place: Installation;

  afterEach(async () => place.close());

  it.each([
    {
      name: 'without any',
      vars: { chat: {}, admin: {} },
      works: { chat: 503, panel: 503, timer: 'exception' },
      traces: [
        'page: missing setting SECRETS_KEY',
        'panel: missing setting ORIGIN',
        'timer: missing setting ORIGIN',
      ],
    },
    {
      name: 'with a price that is no number',
      vars: { chat: { ...chat, DEMO_MODEL: 'low' }, admin: { ...admin, DEMO_MODEL: 'low' } },
      works: { chat: 503, panel: 503, timer: 'exception' },
      traces: ['page', 'panel', 'timer'].map((kind) => `${kind}: wrong setting DEMO_MODEL`),
    },
    {
      name: 'with a key and an address that are none',
      vars: {
        chat: { ...chat, SECRETS_KEY: 'short' },
        admin: { ...admin, ORIGIN: 'panel' },
      },
      works: { chat: 503, panel: 503, timer: 'exception' },
      traces: [
        'page: wrong setting SECRETS_KEY',
        'panel: wrong setting ORIGIN',
        'timer: wrong setting ORIGIN',
      ],
    },
    {
      name: 'with an address that anybody on the way could read',
      vars: { chat, admin: { ...admin, ORIGIN: 'http://panel.example.com' } },
      works: { chat: 200, panel: 503, timer: 'exception' },
      traces: ['panel: wrong setting ORIGIN', 'timer: wrong setting ORIGIN'],
    },
    {
      name: 'with a backup key that is none',
      vars: { chat, admin: { ...admin, BACKUP_KEY: 'not a key' } },
      works: { chat: 200, panel: 503, timer: 'exception' },
      traces: ['panel: wrong setting BACKUP_KEY', 'timer: wrong setting BACKUP_KEY'],
    },
    {
      name: 'without the address of the chat',
      vars: { chat, admin: { ...admin, CHAT_ORIGIN: '' } },
      works: { chat: 200, panel: 503, timer: 'ok' },
      traces: ['panel: missing setting CHAT_ORIGIN'],
    },
    {
      name: 'without the team of Cloudflare Access',
      vars: { chat, admin: { ...admin, ...ACCESS, ACCESS_TEAM: '' } },
      works: { chat: 200, panel: 503, timer: 'ok' },
      traces: ['panel: missing setting ACCESS_TEAM'],
    },
    {
      name: 'without the audience of Cloudflare Access',
      vars: { chat, admin: { ...admin, ...ACCESS, ACCESS_AUDIENCE: '' } },
      works: { chat: 200, panel: 503, timer: 'ok' },
      traces: ['panel: missing setting ACCESS_AUDIENCE'],
    },
  ])(
    '$name, what needs it does not work at all, and a trace says why',
    async ({ vars, works, traces }) => {
      place = await startInstallation(vars);
      const health = await place.chat('GET', '/health');
      const panel = await place.panel(new Request('http://localhost/health'));
      const { outcome: timer } = await place.timer(EVERY_MINUTE);
      expect({ chat: health.status, panel: panel.status, timer }).toStrictEqual(works);
      await expect.poll(async () => failuresIn(place)).toStrictEqual(traces);
    },
    60_000,
  );

  it('with both of Cloudflare Access, it signs staff in, and passkeys do not', async () => {
    place = await startInstallation({ chat, admin: { ...admin, ...ACCESS } });
    const { panel, auth } = place.browser();
    const session = await panel.session.$get();
    expect(await session.json()).toMatchObject({ person: null, company: { email: null } });
    expect((await auth.passkey.options.$post()).status).toBe(401);
  }, 60_000);
});

/** The traces of errors that no other trace tells about. */
async function failuresIn({ data }: Installation): Promise<string[]> {
  const query = "select kind, outcome from trace where outcome like 'failed: %' order by kind";
  const { results } = await data.DB.prepare(query).all<{ kind: string; outcome: string }>();
  return results.map(({ kind, outcome }) => outcome.replace('failed', kind));
}

function fiveDigits(index: number): string {
  return String(index).padStart(5, '0');
}

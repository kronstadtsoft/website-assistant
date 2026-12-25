import { must } from '@website-assistant/core/must';
import { d1, type Sql } from '@website-assistant/database';
import { type Ask, join, tokenIn } from '@website-assistant/identity/testing/browser';
import { passkeyDevice } from '@website-assistant/identity/testing/passkey-device';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readDemo } from '../local/demo.ts';
import { finishFirstStart } from '../local/first-start.ts';
import { type Installation, startInstallation } from '../testing/installation.ts';
import { openChat } from '../testing/visitor.ts';

const PANEL = 'http://localhost';

describe(finishFirstStart, () => {
  let place: Installation;
  let sql: Sql;

  beforeAll(async () => {
    place = await startInstallation();
    sql = d1(place.data.DB);
  }, 60_000);

  afterAll(async () => place.close());

  /** The panel, for a process that ends when it has got so many answers. */
  function endsAfter(answers: number): Ask {
    const asked: Request[] = [];
    return async (request) => {
      asked.push(request);
      if (asked.length > answers) {
        throw new Error('interrupted');
      }
      return place.panel(request);
    };
  }

  it('goes on where it was interrupted, until everything is there', async () => {
    const { texts } = await readDemo();
    // Two answers let the helper in, and two say what is there. The fifth is one step further each time: a new text, or
    // its publication, and at last the invitation.
    const steps = texts.flatMap(() => [5, 5]);
    for (const answers of [0, 1, 2, 3, 4, ...steps]) {
      const start = finishFirstStart(sql, endsAfter(answers), PANEL);
      await expect(start).rejects.toThrow('interrupted');
    }
    const link = must(await finishFirstStart(sql, endsAfter(5), PANEL));

    const owner = place.browser();
    expect(await join(owner, tokenIn(link), passkeyDevice(PANEL))).toBe(204);
    const listed = await owner.panel.sites[':site'].texts.$get({ param: { site: 'demo' } });
    const published = await listed.json();
    expect(published.map(({ title }) => title).toSorted()).toStrictEqual(
      texts.map(({ title }) => title).toSorted(),
    );
    expect(published.map((text) => text.published)).toStrictEqual([1, 1, 1, 1]);
    const visitor = await openChat(place);
    expect(await visitor.answerTo('Cât costă revizia de bicicletă?')).toMatchObject({
      outcome: 'answered',
    });
  }, 60_000);

  it('happens once, whether the link was used or not', async () => {
    expect(await finishFirstStart(sql, endsAfter(0), PANEL)).toBeNull();
  });
});

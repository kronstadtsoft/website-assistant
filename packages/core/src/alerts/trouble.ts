// What is wrong right now. Whoever asks again gets the same alerts, and the store knows which ones are new.
import type { Keyring } from '../ai/keyring.ts';
import type { ChoreStore } from '../chores/chore-store.ts';
import { lateChores } from '../chores/late.ts';
import { capsInTheWay } from '../money/caps.ts';
import type { EndedQuestion, Spending, UsageStore } from '../money/usage.ts';
import { allDone } from '../shared/all-done.ts';
import { DAY, dayOf, HOUR, MINUTE, monthIn } from '../shared/time.ts';
import { inNanoUsd } from '../shared/values.ts';
import type { SiteSettings } from '../site/settings.ts';
import type { SiteState } from '../site/site-store.ts';
import type { WebsiteStore } from '../website/website-store.ts';
import type { Alert } from './alert-store.ts';

/** Answers fail when at least this many of the newest ones did, and at least half of them, and the last one just now. */
const NEWEST = 10;
const FAILING = 3;
const HALF = 0.5;
/** Much longer than the time between two looks, so that nothing falls between them. */
const JUST_NOW_MINUTES = 15;
const JUST_NOW = JUST_NOW_MINUTES * MINUTE;
/** While answers go on failing, people hear of it once in each such part of a day. */
const PART_OF_DAY_HOURS = 6;
const PERCENT = 100;
/** A website can be away for a while. */
const AWAY_DAYS = 2;

type Caps = SiteSettings['caps'];

export interface TroubleDeps {
  usage: UsageStore;
  websites: Pick<WebsiteStore, 'failing'>;
  chores: ChoreStore;
  keyring: Pick<Keyring, 'pairFor'>;
}

export async function findTrouble(
  deps: TroubleDeps,
  sites: SiteState[],
  now: number,
): Promise<Alert[]> {
  const live = sites.filter(({ version }) => version !== null);
  const [late, away, ...ofSites] = await Promise.all([
    lateChores(deps.chores, now),
    deps.websites.failing(),
    ...live.map(async (site) => troubleWith(site, deps, now)),
  ]);
  // This is one of them. If it is late itself, the timer stood still, and the others get a chance to run first.
  const chores = late.includes('look for trouble') ? [] : late;
  return [
    ...ofSites.flat(),
    ...away
      .filter(
        ({ site, since }) => now - since >= AWAY_DAYS * DAY && live.some(({ id }) => id === site),
      )
      .map(({ site, since }) =>
        troubleOf('website', site, { detail: null, when: String(since), at: now }),
      ),
    ...chores.map((chore) =>
      troubleOf('late chore', null, { detail: chore, when: dayOf(now), at: now }),
    ),
  ];
}

async function troubleWith(
  { id, settings }: SiteState,
  { usage, keyring }: TroubleDeps,
  now: number,
): Promise<Alert[]> {
  const [models, questions, spent] = await Promise.all([
    keyring.pairFor(settings.models),
    usage.ended(id, now, NEWEST),
    allDone(
      momentsBefore(now).map(async (at) => ({ at, ...(await usage.spending(id, dayOf(at))) })),
    ),
  ]);
  // The whole month is looked at once, as it was at its end or as it is now.
  const months = new Map(spent.map((one) => [monthAt(one.at), one]));
  const all: (Alert | false)[] = [
    !models.ok && troubleOf('no model', id, { detail: null, when: dayOf(now), at: now }),
    isFailing(questions, now) &&
      troubleOf('failing', id, { detail: null, when: partOfDay(now), at: now }),
    ...spent.flatMap((one) => spentInDay(id, settings.caps, one)),
    ...[...months.values()].flatMap((one) => spentInMonth(id, settings.caps, one)),
  ];
  return all.filter((one) => one !== false);
}

/** What a site had spent until this moment, in its day and in its month. */
interface Spent extends Spending {
  at: number;
}

/** One moment in each day that the last minutes belong to. A day can end between a refusal and the next look. */
function momentsBefore(now: number): number[] {
  const today = now - (now % DAY);
  return now - JUST_NOW < today ? [today - 1, now] : [now];
}

function monthAt(at: number): string {
  return monthIn(dayOf(at));
}

/** A cap that was raised since then can be reached again, so it is part of the identifier. */
function spentInDay(site: string, caps: Caps, { refusedAt, at }: Spent): Alert[] {
  return capsInTheWay(refusedAt, caps)
    .filter(({ period }) => period === 'day')
    .map(({ usd }) =>
      troubleOf('day cap', site, { detail: String(usd), when: `${dayOf(at)}/${usd}`, at }),
    );
}

function spentInMonth(site: string, caps: Caps, { refusedAt, nanoUsd, at }: Spent): Alert[] {
  const reached = capsInTheWay(refusedAt, caps).find(({ period }) => period === 'month');
  if (reached) {
    const { usd } = reached;
    return [
      troubleOf('month cap', site, { detail: String(usd), when: `${monthAt(at)}/${usd}`, at }),
    ];
  }
  const { month, warnAt } = caps;
  const isNear = month > 0 && nanoUsd >= (inNanoUsd(month) * warnAt) / PERCENT;
  const when = `${monthAt(at)}/${month}/${warnAt}`;
  return isNear ? [troubleOf('near cap', site, { detail: String(warnAt), when, at })] : [];
}

function isFailing(questions: EndedQuestion[], now: number): boolean {
  const failed = questions.filter((question) => question.failed);
  const [last] = failed;
  return (
    last !== undefined &&
    last.askedAt > now - JUST_NOW &&
    failed.length >= FAILING &&
    failed.length >= questions.length * HALF
  );
}

function partOfDay(now: number): string {
  return String(Math.floor(now / (PART_OF_DAY_HOURS * HOUR)));
}

function troubleOf(
  kind: Alert['kind'],
  site: string | null,
  { detail, when, at }: { detail: string | null; when: string; at: number },
): Alert {
  return { id: [kind, site ?? detail, when].join('/'), kind, site, detail, at };
}

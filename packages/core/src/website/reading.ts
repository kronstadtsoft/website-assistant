// Reads the websites of all sites, a few pages at a time. A round goes on in the next run of the timer until every page was read.
import { allDone } from '../shared/all-done.ts';
import { RefusedError } from '../shared/errors.ts';
import { LEASE } from '../shared/lease.ts';
import { must } from '../shared/must.ts';
import { visible } from '../shared/plain-text.ts';
import { hashOf, type Ids } from '../shared/secrets.ts';
import { type Clock, DAY, HOUR, SECOND } from '../shared/time.ts';
import { KEEP_PAGES_DAYS, MAX_TEXT, MAX_WEBSITE, type Rhythm } from '../shared/values.ts';
import { type FoundPage, originalOf, pagesUnder, placeIn, RANK, type Rank } from './address.ts';
import { RoundPages } from './round-pages.ts';
import type { KnownPage, Listing, NewText, Result, Round, RoundStore } from './round-store.ts';
import type { PageRead, Visit, WebReader } from './web-reader.ts';

/** After this a run begins no more pages. The timer calls the next one soon. */
const WORK_SECONDS = 90;
/** How many pages one run reads. It is less than the smallest number of requests that a platform allows. */
const PAGES_IN_RUN = 35;
/** So many are read at the same time, so that a small website does not feel it. */
const AT_ONCE = 2;

const RHYTHM_DAYS: Record<Rhythm, number> = { day: 1, week: 7 };

export interface Websites {
  /** Goes on with one website. Returns how many pages it read, or that it could not because another run is at it. */
  work: () => Promise<number | 'busy'>;
}

export interface ReadingDeps {
  rounds: RoundStore;
  reader: WebReader;
  clock: Clock;
  ids: Ids;
}

export function createWebsites(deps: ReadingDeps): Websites {
  return {
    async work() {
      const { clock, ids, rounds } = deps;
      const now = clock.now();
      const round = await rounds.take(ids.id(), now, now + LEASE);
      if (round === null) {
        return 0;
      }
      if (round === 'busy') {
        return round;
      }
      const pages = new RoundPages(round, await rounds.pages(round.site, now));
      return new Run(deps, round, pages).work();
    },
  };
}

/** What one run of the timer does for a website. */
class Run {
  readonly #deps: ReadingDeps;
  readonly #round: Round;
  readonly #pages: RoundPages;
  readonly #visit: Visit;
  readonly #stopAt: number;
  #count = 0;

  constructor(deps: ReadingDeps, round: Round, pages: RoundPages) {
    this.#deps = deps;
    this.#round = round;
    this.#pages = pages;
    this.#visit = deps.reader.visit();
    this.#stopAt = deps.clock.now() + WORK_SECONDS * SECOND;
  }

  async work(): Promise<number | 'busy'> {
    try {
      await this.#goOn();
      return this.#count;
    } catch (error) {
      // Staff changed the settings meanwhile, or this run was too slow. The next one goes on.
      if (error instanceof RefusedError) {
        return this.#count === 0 ? 'busy' : this.#count;
      }
      throw error;
    }
  }

  async #goOn(): Promise<void> {
    const { clock, rounds } = this.#deps;
    if (this.#round.list === null || this.#round.list === 'tried') {
      await this.#begin();
    }
    while (this.#count < PAGES_IN_RUN && clock.now() < this.#stopAt) {
      const pages = this.#pages.next(Math.min(AT_ONCE, PAGES_IN_RUN - this.#count));
      if (pages.length === 0) {
        await this.#end();
        return;
      }
      await this.#read(pages);
    }
    await rounds.leave(this.#round, clock.now());
  }

  async #begin(): Promise<void> {
    const { address } = this.#round.settings;
    const start = pagesUnder(address, [address], RANK.start);
    // Noted first, so that a list on which runs break off does not stop the website for ever.
    await this.#list(start, this.#round.list === null ? 'tried' : 'broken');
    const { pages, isWhole } = await this.#visit.listed(address);
    const found = [...start, ...pagesUnder(address, pages, RANK.far)];
    await this.#list(found, isWhole ? 'whole' : 'broken');
  }

  async #list(found: FoundPage[], list: Listing): Promise<void> {
    const pages = this.#pages.list(found, list === 'whole', () => this.#newId());
    await this.#deps.rounds.begin(this.#round, { found: pages, list });
  }

  /** Asks for all of them at once. What came of one can change what becomes of the next, so they are saved in turn. */
  async #read(pages: KnownPage[]): Promise<void> {
    await this.#deps.rounds.try(
      this.#round,
      pages.map(({ id }) => id),
    );
    const read = await allDone(
      pages.map(async ({ url, rank }) => this.#visit.read(url, rank === RANK.start)),
    );
    for (const [index, page] of pages.entries()) {
      await this.#save(page, must(read[index]));
    }
  }

  async #save(page: KnownPage, read: PageRead): Promise<void> {
    const { clock, rounds } = this.#deps;
    const { address } = this.#round.settings;
    const original =
      read.state === 'read' && page.rank !== RANK.start
        ? originalOf(page.url, read.sameAs, address)
        : null;
    const found = this.#pages.add(foundIn(read, original, page.rank, address), () => this.#newId());
    const { state, text } = await resultOf(read, page.url);
    const isPartial = 'isPartial' in read;
    const { outdated, ...result } = this.#pages.finish(page, { state, text, isPartial, original });
    const at = clock.now();
    await rounds.save(
      this.#round,
      { id: page.id, ...result, at, usedUntil: at + KEEP_PAGES_DAYS * DAY },
      { found, outdated },
    );
    this.#count += 1;
  }

  async #end(): Promise<void> {
    const { clock, rounds } = this.#deps;
    for (const page of this.#pages.givenUp) {
      await this.#save(page, { state: 'failed' });
    }
    const { beganAt, settings } = this.#round;
    const { wentWell, skipped, gone } = this.#pages;
    const forbidden = await this.#forbidden(new Set(gone));
    const now = clock.now();
    await rounds.end(this.#round, {
      now,
      nextAt: wentWell ? beganAt + RHYTHM_DAYS[settings.rhythm] * DAY : now + HOUR,
      wentWell,
      skipped,
      gone: [...gone, ...forbidden],
    });
  }

  /** The website can have new rules about what may be read. They count at once, also for pages that nobody looked at now. */
  async #forbidden(gone: Set<string>): Promise<string[]> {
    const left = this.#pages.unconfirmed.filter(({ id }) => !gone.has(id));
    const checked = await allDone(
      left.map(async ({ id, url }) => ((await this.#visit.allows(url)) ? [] : id)),
    );
    return checked.flat();
  }

  /** The texts have identifiers of their own, and none of them begins like this. */
  #newId(): string {
    return `page-${this.#deps.ids.id()}`;
  }
}

/** The pages of the website that this one leads to. */
function foundIn(
  read: PageRead,
  original: string | null,
  rank: Rank,
  address: string,
): FoundPage[] {
  if (read.state === 'moved') {
    // Also the start page can be elsewhere, such as under /ro.
    return pagesUnder(address, [read.to], rank);
  }
  const links = 'links' in read ? read.links : [];
  const behind = rank === RANK.start ? RANK.near : RANK.far;
  return [
    ...pagesUnder(address, original === null ? [] : [original], RANK.far),
    ...pagesUnder(address, links, behind),
  ];
}

async function resultOf(
  read: PageRead,
  url: string,
): Promise<{ state: Result; text: NewText | null }> {
  if (read.state !== 'read') {
    return { state: read.state, text: null };
  }
  const body = visible(read.body).trim();
  if (body === '') {
    return { state: 'no text', text: null };
  }
  if (body.length > MAX_WEBSITE.body) {
    return { state: 'too large', text: null };
  }
  const title = (visible(read.title).trim() || placeIn(url)).slice(0, MAX_TEXT.title);
  return { state: 'read', text: { title, body, hash: await hashOf(`${title}\n${body}`) } };
}

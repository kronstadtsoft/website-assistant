// The pages of a website during one round, and all that is decided about them: which come next, which are the same, which
// are gone, and when it is enough. It reads and stores nothing.
import { MAX_WEBSITE } from '../shared/values.ts';
import { type FoundPage, isLeftOut, isUnder, RANK, ruleOf } from './address.ts';
import type { KnownPage, NewText, PageToRead, ReadPage, Result, Round } from './round-store.ts';

/** So often runs may break off on a page in one round. Then the others go on without it. */
const MOST_TRIES = 2;
/** The page may be there again the next time, so its text stays for a while. */
const MAY_PASS: ReadonlySet<Result> = new Set(['refused', 'failed']);
/** Nobody knows where these lead, so a page that nobody found may still be behind them. */
const WITHOUT_LINKS: ReadonlySet<Result> = new Set([...MAY_PASS, 'too large']);

/** An old text that is so many times longer says clearly more. */
const CLEARLY = 2;

/** What a run got of a page. */
interface Finished {
  state: Result;
  text: NewText | null;
  /** The reader could not see all of it now. */
  isPartial: boolean;
  /** The page that this one names as its original. */
  original: string | null;
}

export class RoundPages {
  readonly #round: Round;
  readonly #pages: Map<string, KnownPage>;
  /** The texts of this round, so that a page with the same one is a copy. */
  readonly #hashes: Set<string>;
  #isListWhole: boolean;

  constructor(round: Round, pages: KnownPage[]) {
    this.#round = round;
    this.#isListWhole = round.list === 'whole';
    this.#pages = new Map(pages.map((page) => [page.url, page]));
    const read = pages.filter((page) => this.#isDone(page) && page.state === 'read');
    this.#hashes = new Set(read.flatMap(({ text }) => text?.hash ?? []));
  }

  /** Begins with the start page and what the website lists itself. `isWhole` is false when that could not be read. */
  list(found: FoundPage[], isWhole: boolean, newId: () => string): PageToRead[] {
    this.#isListWhole = isWhole;
    // A long blog that nobody wants must not take the places of the others.
    const [wanted = [], others = []] = [true, false].map((isWanted) =>
      found.filter((page) => this.#leadsOn(page) === isWanted).toSorted(byRank),
    );
    return this.add([...wanted, ...others].slice(0, MAX_WEBSITE.listed), newId);
  }

  /** Notes pages that are on the website. Returns those that are new in this round, or nearer to the start page than it seemed. */
  add(found: FoundPage[], newId: () => string): PageToRead[] {
    const changed = new Set<KnownPage>();
    let room = MAX_WEBSITE.found - this.#ofRound().length;
    for (const { url, rank } of found) {
      const known = this.#pages.get(url);
      const isHere = known !== undefined && this.#isHere(known);
      if (isHere ? rank < known.rank : room > 0) {
        const page = known ?? newPage(url, newId());
        Object.assign(page, { rank, found: this.#round.number });
        this.#pages.set(url, page);
        changed.add(page);
        room -= isHere ? 0 : 1;
      }
    }
    return Array.from(changed, ({ id, url, rank }) => ({ id, url, rank }));
  }

  /** The next pages, at most `most`. None when all were read, or as many as the assistant takes from a website. */
  next(most: number): KnownPage[] {
    const done = this.#all().filter((page) => this.#isDone(page));
    const room = Math.min(
      most,
      MAX_WEBSITE.read - done.length,
      // Each can be as long as a page may be.
      Math.trunc((MAX_WEBSITE.all - lettersOf(done)) / MAX_WEBSITE.body),
    );
    const pages = this.#turn().toSorted(byRank);
    const safe = pages.filter((page) => !this.#wasTried(page));
    // One on which a run broke off is read alone, so that it cannot take another one with it.
    const next = (safe.length > 0 ? safe : pages.slice(0, 1)).slice(0, Math.max(room, 0));
    for (const page of next) {
      page.tries = this.#wasTried(page) ? page.tries + 1 : 1;
      page.tried = this.#round.number;
    }
    return next;
  }

  /** Those whose turn it is, in any order. */
  #turn(): KnownPage[] {
    const left = this.#left();
    const turns = [
      // The start page can lead to another one, which is then the start page. What it leads to is looked at only then.
      left.filter(({ rank }) => rank === RANK.start),
      left,
      this.#doubtful(),
    ];
    return turns.find((pages) => pages.length > 0) ?? [];
  }

  /** What came of a page, and the pages whose old texts have to go because all of them together are too long. */
  finish(
    page: KnownPage,
    read: Finished,
  ): Pick<ReadPage, 'state' | 'text'> & { outdated: string[] } {
    const { text } = read;
    const result = this.#resultOf(page, read);
    const isText = typeof result.text === 'object';
    if (isText && text) {
      page.text = { title: text.title, hash: text.hash, letters: text.body.length };
      this.#hashes.add(text.hash);
    } else if (result.text === 'none') {
      page.text = null;
    }
    page.state = result.state;
    page.done = this.#round.number;
    page.tries = 0;
    return { ...result, outdated: isText ? this.#makeRoom() : [] };
  }

  #resultOf(
    page: KnownPage,
    { state, text, isPartial, original }: Finished,
  ): Pick<ReadPage, 'state' | 'text'> {
    if (isPartial && saysMore(page, text)) {
      return { state: 'failed', text: 'old' };
    }
    if (!text) {
      return { state, text: MAY_PASS.has(state) ? 'old' : 'none' };
    }
    const { leaveOut } = this.#round.settings;
    if (isLeftOut(leaveOut, page.url)) {
      return { state, text: 'none' };
    }
    const isUnwanted = original !== null && isLeftOut(leaveOut, original);
    if (isUnwanted || this.#hashes.has(text.hash) || this.#isRead(original, text.title)) {
      return { state: 'copy', text: 'none' };
    }
    return { state, text };
  }

  /** Whether the page that another one names as its original was read, and looks like it. Many websites name a wrong one. */
  #isRead(original: string | null, title: string): boolean {
    const page = this.#pages.get(original ?? '');
    const isRead = page !== undefined && this.#isDone(page) && page.state === 'read';
    return isRead && page.text?.title === title;
  }

  /** The old texts that nobody has confirmed in this round, and that go first when there is no room. */
  #makeRoom(): string[] {
    const texts = this.#withText();
    const old = texts.filter((page) => !this.#isDone(page)).toSorted(byRank);
    const outdated: string[] = [];
    let [count, letters] = [texts.length, lettersOf(texts)];
    while (count > MAX_WEBSITE.read || letters > MAX_WEBSITE.all) {
      // First those that this round has not found again.
      const page = old.findLast((one) => !this.#isHere(one)) ?? old.at(-1);
      if (!page) {
        break;
      }
      old.splice(old.indexOf(page), 1);
      count -= 1;
      letters -= page.text?.letters ?? 0;
      page.text = null;
      outdated.push(page.id);
    }
    return outdated;
  }

  /** Whether anything of the website could be read. */
  get wentWell(): boolean {
    return this.#ofRound().some((page) => this.#isDone(page) && page.state === 'read');
  }

  /** Those on which runs broke off too often. */
  get givenUp(): KnownPage[] {
    return this.#all().filter(
      (page) => this.#wasTried(page) && !this.#isDone(page) && page.tries >= MOST_TRIES,
    );
  }

  /** How many were found and not read. */
  get skipped(): number {
    return this.#left().length;
  }

  /** Those with a text that this round has not looked at. */
  get unconfirmed(): KnownPage[] {
    return this.#withText().filter((page) => !this.#isDone(page));
  }

  /** Those that are not on the website any more. A text stays as long as nobody can be sure. */
  get gone(): string[] {
    const { address } = this.#round.settings;
    const [wentWell, isWhole] = [this.wentWell, this.#isWhole];
    return this.#all()
      .filter((page) => !this.#isHere(page))
      .filter(({ text, url }) => !text || (wentWell && (isWhole || !isUnder(address, url))))
      .map(({ id }) => id);
  }

  get #isWhole(): boolean {
    const here = this.#ofRound();
    const isUnsure = here.some((page) => this.#isDone(page) && WITHOUT_LINKS.has(page.state));
    return (
      this.#isListWhole &&
      !isUnsure &&
      here.length < MAX_WEBSITE.found &&
      here.every((page) => this.#isDone(page) || !this.#leadsOn(page))
    );
  }

  #all(): KnownPage[] {
    return [...this.#pages.values()];
  }

  #ofRound(): KnownPage[] {
    return this.#all().filter((page) => this.#isHere(page));
  }

  #withText(): KnownPage[] {
    return this.#all().filter(({ text }) => text !== null);
  }

  /** Nobody found these, and nobody can be sure that they are gone. So they are asked themselves. */
  #doubtful(): KnownPage[] {
    const { address } = this.#round.settings;
    return !this.wentWell || this.#isWhole
      ? []
      : this.unconfirmed.filter(
          (page) => !this.#isHere(page) && isUnder(address, page.url) && this.#isLeft(page),
        );
  }

  /** The pages of this round that are still to be read. */
  #left(): KnownPage[] {
    return this.#all().filter(
      (page) => this.#isHere(page) && this.#leadsOn(page) && this.#isLeft(page),
    );
  }

  #isLeft(page: KnownPage): boolean {
    const { leaveOut } = this.#round.settings;
    const mayTry = !this.#wasTried(page) || page.tries < MOST_TRIES;
    // Staff can want a page again, after it was looked at without its text.
    const isWanted = page.state === 'read' && !page.text && !isLeftOut(leaveOut, page.url);
    return mayTry && (!this.#isDone(page) || isWanted);
  }

  /**
   * The start page and those that are left out by their name are not used, but they can be the only way to others. Whoever
   * leaves out all that begins like something wants nothing of it.
   */
  #leadsOn({ url, rank }: FoundPage): boolean {
    const many = this.#round.settings.leaveOut.filter((rule) => ruleOf(rule).isStart);
    return rank === RANK.start || !isLeftOut(many, url);
  }

  #isHere({ found }: KnownPage): boolean {
    return found === this.#round.number;
  }

  #isDone(page: KnownPage): boolean {
    return page.done === this.#round.number;
  }

  /** Whether a run set out to read it, and nothing came of it. */
  #wasTried({ tried, tries }: KnownPage): boolean {
    return tried === this.#round.number && tries > 0;
  }
}

function saysMore({ text: old }: KnownPage, text: NewText | null): boolean {
  return old !== null && old.letters >= CLEARLY * (text?.body.length ?? 0);
}

function newPage(url: string, id: string): KnownPage {
  return {
    id,
    url,
    rank: RANK.last,
    state: 'waiting',
    found: 0,
    tried: 0,
    tries: 0,
    done: 0,
    text: null,
  };
}

function lettersOf(pages: KnownPage[]): number {
  let letters = 0;
  for (const { text } of pages) {
    letters += text?.letters ?? 0;
  }
  return letters;
}

/** What is read first when there are more than fit. A short address is more often a page that matters. */
function byRank(one: FoundPage, other: FoundPage): number {
  return (
    one.rank - other.rank ||
    one.url.length - other.url.length ||
    one.url.localeCompare(other.url, 'en')
  );
}

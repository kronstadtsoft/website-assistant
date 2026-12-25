import type { Listed, PageRead, WebReader } from '../src/website/web-reader.ts';

export const ADDRESS = 'https://shop.example.com/';

/** A website whose pages a test writes. */
export interface TestWebsite extends WebReader {
  /** By their address. All others are missing. */
  pages: Map<string, PageRead>;
  /** What it lists itself. */
  listed: Listed;
  /** Which pages were asked for, and whether as the start page. */
  asked: { url: string; isStart: boolean }[];
  /** What the website lets nobody read now. */
  forbidden: Set<string>;
  /** What happens elsewhere while a page is read. */
  meanwhile: () => Promise<void>;
}

export function testWebsite(pages: Record<string, PageRead> = {}): TestWebsite {
  return {
    pages: new Map(Object.entries(pages)),
    listed: { pages: [], isWhole: true },
    asked: [],
    forbidden: new Set(),
    async meanwhile() {
      // Nothing, unless a test says so.
    },
    visit() {
      return {
        listed: async () => this.listed,
        allows: async (url) => !this.forbidden.has(url),
        read: async (url, isStart) => {
          this.asked.push({ url, isStart });
          await this.meanwhile();
          return this.pages.get(url) ?? { state: 'missing' };
        },
      };
    },
  };
}

/** A page that could be read. */
export function pageOf(body: string, ...links: string[]): Extract<PageRead, { state: 'read' }> {
  return { state: 'read', title: `Despre ${body}`, body, sameAs: null, links };
}

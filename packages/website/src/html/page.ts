// What a page says, and what it says about itself.
import { pageAddress } from '@website-assistant/core/website-address';
import { type DefaultTreeAdapterTypes, defaultTreeAdapter, html as names, parse } from 'parse5';
import { READERS, wishesIn } from '../rules.ts';
import { bodyOf } from './body.ts';
import { isContactLink } from './contact-link.ts';
import {
  attribute,
  type Element,
  elementsIn,
  hrefOf,
  inOneLine,
  isText,
  smallListIn,
} from './elements.ts';
import { textOfPage } from './main-part.ts';
import { Room, TooLargeError } from './room.ts';
import type { Block } from './to-text.ts';
import { uncover } from './windows.ts';

interface Page {
  title: string;
  body: string;
  /** As full addresses, on any website. */
  links: string[];
  /** The address that the page calls its own, when it is another one. */
  sameAs: string | null;
  /** What it asks machines to do with it, such as "noindex". */
  wishes: string[];
}

/** Each part of a page takes up to a thousand bytes of memory, and two pages are read at the same time. */
const MOST_PARTS = 30_000;
/** So many attributes count like a part. They are looked through in each copy of what the page does not close. */
const ATTRIBUTES = 10;
/** In letters, of all that is written on the way to the text of a page. */
const MOST_WRITTEN = 1_000_000;

/** Null when it is too large. */
export function pageOf(html: string, url: string, isStart: boolean): Page | null {
  try {
    return read(treeOf(html), url, isStart);
  } catch (error) {
    if (error instanceof TooLargeError) {
      return null;
    }
    throw error;
  }
}

/** A few tags can make very many parts, because what a page does not close goes on in all that follows. */
function treeOf(html: string): DefaultTreeAdapterTypes.Document {
  const room = new Room(MOST_PARTS);
  return parse(html, {
    treeAdapter: {
      ...defaultTreeAdapter,
      createElement(name, namespace, attributes) {
        room.take(1 + Math.trunc(attributes.length / ATTRIBUTES));
        return defaultTreeAdapter.createElement(name, namespace, attributes);
      },
      createCommentNode(words) {
        room.take(1);
        return defaultTreeAdapter.createCommentNode(words);
      },
    },
  });
}

function read(page: DefaultTreeAdapterTypes.Document, url: string, isStart: boolean): Page {
  const all = elementsIn(page);
  // The first one can say only in which window links open.
  const [base = url] = named(all, 'base').flatMap((one) => addressOf(one, url) ?? []);
  const canonical = named(all, 'link').find((link) => smallListIn(link, 'rel').has('canonical'));
  const sameAs = addressOf(canonical, base);
  const [bodyElement] = named(all, 'body');
  if (bodyElement) {
    uncover(bodyElement);
  }
  const { beside, blocks } = bodyElement
    ? textOfPage(bodyElement, isStart, new Room(MOST_WRITTEN))
    : { beside: [], blocks: [] };
  const heading = mainHeadingOf(blocks);
  const title = titleOf(named(all, 'title')[0], heading?.text ?? '');
  return {
    title,
    body: [...beside, withoutTitle(blocks, heading, title)]
      .map((some) => bodyOf(some))
      .join('\n\n'),
    links: linksOf(all, base),
    sameAs: sameAs === pageAddress(url) ? null : sameAs,
    wishes: named(all, 'meta')
      .filter((meta) => READERS.has((attribute(meta, 'name') ?? '').toLowerCase()))
      .flatMap((meta) => wishesIn(attribute(meta, 'content') ?? '')),
  };
}

function named(all: Element[], name: string): Element[] {
  // A drawing can have a title too.
  return all.filter(
    ({ tagName, namespaceURI }) => tagName === name && namespaceURI === names.NS.HTML,
  );
}

/** The highest heading, when there is only one. Several of them are parts of the page. */
function mainHeadingOf(blocks: Block[]): Block | undefined {
  const [first, ...others] = blocks.filter(({ level }) => level === 1);
  return others.length === 0 ? first : undefined;
}

function titleOf(element: Element | undefined, heading: string): string {
  const words = element?.childNodes.map((node) => (isText(node) ? node.value : '')).join('') ?? '';
  const title = inOneLine(words);
  return title === '' || (heading !== '' && isWithName(title, heading)) ? heading : title;
}

/** "Delivery | The shop" is the heading "Delivery" and a name. A number behind a dash belongs to what the page says. */
function isWithName(title: string, heading: string): boolean {
  return (
    title.toLowerCase().startsWith(heading.toLowerCase()) &&
    /^(?:\s*[|·•»]|\s+[-\u2013\u2014]\s\D*$)/u.test(title.slice(heading.length))
  );
}

/** It stands above the body anyway. When there is nothing else, it is what the page says. */
function withoutTitle(blocks: Block[], heading: Block | undefined, title: string): Block[] {
  return heading?.text === title && blocks.length > 1
    ? blocks.filter((block) => block !== heading)
    : blocks;
}

function linksOf(all: Element[], base: string): string[] {
  const links = all
    .filter(({ tagName }) => tagName === 'a' || tagName === 'area')
    .filter((link) => !smallListIn(link, 'rel').has('nofollow') && !isContactLink(link))
    .flatMap((link) => addressOf(link, base) ?? []);
  return [...new Set(links)];
}

function addressOf(element: Element | undefined, base: string): string | null {
  return pageAddress(element === undefined ? '' : hrefOf(element), base);
}

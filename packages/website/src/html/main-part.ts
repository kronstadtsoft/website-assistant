// Finds the part of a page that is about its subject, and what the start page says around it for whoever wants to come,
// call or write.
import { besidePersonal, personalIn } from '@website-assistant/core/contacts';
import { isContactLink, plainContact } from './contact-link.ts';
import {
  aroundOf,
  attribute,
  type Element,
  isInMenu,
  isNavigation,
  namesOf,
  roleOf,
  wordsIn,
} from './elements.ts';
import { isTab } from './openers.ts';
import { firstIn, type Part, partOf, partsOf, without } from './part.ts';
import type { Room } from './room.ts';
import { type Block, blocksOf } from './to-text.ts';

interface MainText {
  /** Each with its own name, and apart from the others. */
  beside: Block[][];
  blocks: Block[];
}

/** With fewer letters, what calls itself the main part is not the whole of it. */
const ENOUGH = 200;

/** All that is written on the way needs its place in the room. */
export function textOfPage(body: Element, isStart: boolean, room: Room): MainText {
  const page = partOf(body);
  const main = firstIn(page, isMain);
  const own = main && without(main, isUnwanted);
  const isEnough = own !== undefined && own.letters >= ENOUGH;
  const blocks = textIn(isEnough ? own : without(page, isUnwanted), room);
  const way = new Set(isEnough && main ? aroundOf(main.element) : []);
  const isRead = isStart && blocks.length > 0;
  return { beside: isRead ? besideText(besideMain(page, way), blocks, room) : [], blocks };
}

function textIn(part: Part, room: Room): Block[] {
  return blocksOf(part, room).filter((block) => !isCopyright(block));
}

function isMain({ tag, element }: Part): boolean {
  return tag === 'main' || roleOf(element) === 'main';
}

function isUnwanted(part: Part): boolean {
  return (isNavigation(part.element) && !holdsTabs(part)) || isMenu(part) || isAround(part);
}

function holdsTabs(part: Part): boolean {
  return firstIn(part, ({ element }) => isTab(element)) !== undefined;
}

/** What stands around every page of a website. */
const AROUND_NAMES = wordsIn('header footer aside');
const AROUND_ROLES = wordsIn('banner contentinfo complementary');
const AROUND_IDS =
  /^(?:(?:site|page|main)[-_]?)?(?:header|footer|sidebar)$|^(?:masthead|colophon)$/iu;
/** Many parts of a page have a "header" of their own. */
const AROUND_CLASSES = /^(?:(?:site|page|main)[-_]?)?(?:footer|sidebar)$|^site[-_]?header$/iu;

function isAround({ tag, element, isInside }: Part): boolean {
  const isCalledSo = namesOf(element).some((name) => AROUND_CLASSES.test(name));
  return (
    ((AROUND_NAMES.has(tag) || isCalledSo) && !isInside) ||
    AROUND_ROLES.has(roleOf(element)) ||
    ['id', 'data-elementor-type'].some((name) => AROUND_IDS.test(attribute(element, name) ?? ''))
  );
}

const MENU = /(?:^|[-_])(?:menu|nav|navbar|navigation|breadcrumbs?)(?:$|[-_])/iu;
/** A menu has at least so many links, and hardly any other letters. */
const FEW_LINKS = 3;
const MOSTLY = 0.8;
const FEW_LETTERS = 60;
/** In letters. A link in a menu only names a page, and seldom with a number. */
const LONG_NAME = 50;

/** Only links to other pages, in something that is called a menu. The menu of a restaurant has prices or tells more. */
function isMenu(part: Part): boolean {
  const { element, letters, links, linked, numbered } = part;
  const isCalledSo = namesOf(element).some((name) => MENU.test(name)) && !isMain(part);
  const isOfLinks =
    links >= FEW_LINKS && linked >= MOSTLY * letters && letters - linked < FEW_LETTERS;
  return isCalledSo && isOfLinks && linked < links * LONG_NAME && numbered * 2 < links;
}

/** What stands around the main part, from the outside. `way` are the main part and all that it lies in. */
function besideMain(part: Part, way: ReadonlySet<Element>): Part[] {
  return partsOf(part).flatMap((child) => {
    if (way.has(child.element)) {
      return besideMain(child, isMain(child) ? new Set() : way);
    }
    return way.size > 0 || isUnwanted(child) ? [child] : besideMain(child, way);
  });
}

/** Such as a telephone, the number of a house, or hours. It is not 0, and not a part of a name such as "PSD2". */
const NUMBER = /(?<![\p{L}\d])\d*[1-9]/u;
const YEARS = /\b(?:19|20)\d{2}\b/gu;
/** Years, and how many there are of something. */
const OTHER_NUMBERS = new RegExp(String.raw`${YEARS.source}|\(\d+\)`, 'gu');

/** Nobody but the reader knows what helps whoever wants to come, call or write. So it is all but the links elsewhere. */
function besideText(around: Part[], blocks: Block[], room: Room): Block[][] {
  const told = new Set(blocks.flatMap(({ text }) => plainContactsIn(text)));
  const isPlain = (part: Part): boolean => isPlainLink(part, room);
  return around
    .filter((part) => !isPlain(part))
    .flatMap((part) => sectionsOf(textIn(without(part, isPlain), room)))
    .map((section) =>
      section.filter(({ text }) => {
        const isNew = !isTold(text, told);
        for (const contact of plainContactsIn(text)) {
          told.add(contact);
        }
        return isNew;
      }),
    )
    .filter((section) => section.some((block) => saysSomething(block)))
    .map((section) => section.map((block) => asLine(block)));
}

/** The name of a section says nothing without the section. Some websites write their telephone as a heading. */
function saysSomething({ kind, text }: Block): boolean {
  return kind !== 'heading' || plainContactsIn(text).length > 0;
}

function withoutOtherNumbers(text: string): string {
  return text.replaceAll(OTHER_NUMBERS, '');
}

/** It only leads elsewhere. The address of a business is often a link too, but not in a menu. */
function isPlainLink(part: Part, room: Room): boolean {
  const { tag, element } = part;
  return (
    tag === 'a' &&
    !isContactLink(element) &&
    (isInMenu(element) ||
      !textIn(part, room).some(
        ({ text }) => text.includes('@') || NUMBER.test(withoutOtherNumbers(text)),
      ))
  );
}

/** Whether a line has nothing but contacts that stand elsewhere too. */
function isTold(line: string, told: ReadonlySet<string>): boolean {
  const contacts = personalIn(line);
  return (
    contacts.length > 0 &&
    !/[\p{L}\p{N}]/u.test(besidePersonal(line)) &&
    contacts.every((contact) => told.has(sameFor(contact)))
  );
}

function plainContactsIn(text: string): string[] {
  return personalIn(text).map((contact) => sameFor(contact));
}

/** The same for every way to write it. Two accounts of one bank can have the same digits at their ends. */
function sameFor({ kind, value }: ReturnType<typeof personalIn>[number]): string {
  return kind === 'phone' || kind === 'email' ? plainContact(value) : value;
}

function sectionsOf(blocks: Block[]): Block[][] {
  const sections: Block[][] = [];
  for (const block of blocks.filter(({ kind }) => kind !== 'picture')) {
    const last = sections.at(-1);
    if (last && block.kind !== 'heading') {
      last.push(block);
    } else {
      sections.push([block]);
    }
  }
  return sections;
}

/** Without headings, because these would seem to stand above the main part. */
function asLine({ kind, text }: Block): Block {
  return { kind: kind === 'heading' ? 'text' : 'item', level: 0, text };
}

/** In letters. */
const SHORT = 100;
const COPYRIGHT = /©|^(?:copyright|\(c\))\s.*\b(?:19|20)\d{2}\b/iu;

/** Whose the website is and since when. Another number in it is a contact, or the one of the company. */
function isCopyright({ kind, text }: Block): boolean {
  const isWithNumber = /\d/u.test(text.replaceAll(YEARS, ''));
  return kind !== 'heading' && text.length < SHORT && COPYRIGHT.test(text) && !isWithNumber;
}

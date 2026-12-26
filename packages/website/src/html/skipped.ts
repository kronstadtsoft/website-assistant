// Which parts of a page are not what the owner tells the visitors.
import {
  aroundOf,
  attribute,
  type Element,
  elementsIn,
  hrefOf,
  isCode,
  isElement,
  isHidden,
  isText,
  namesOf,
  roleOf,
  smallListIn,
  wordsIn,
} from './elements.ts';
import { isOffer, isPriceTag } from './numbers.ts';
import { isOpener } from './openers.ts';
import { isWindow } from './windows.ts';

/** Nothing in these is text to read. */
const NEVER = wordsIn('svg math iframe object canvas audio video textarea input datalist');
/** What is struck through does not hold any more, such as an old price. */
const STRUCK_NAMES = wordsIn('del s strike');
const STRUCK = /(?:^|;)\s*text-decoration(?:-line)?\s*:[^;]*\bline-through\b/iu;
const ROLES = wordsIn('search menu menubar progressbar');
/** In a form these answer whoever fills it in. Elsewhere they can tell everybody "No delivery in December". */
const ANSWERS = wordsIn('alert status');

/** Written by visitors, so nobody answers for it. */
const COMMENTS =
  /^(?:(?:wp-block|customer|product|user)[-_])?(?:comment|review)s?(?:[-_](?:area|body|content|form|item|list|respond|section|template|text|wrapper))?$|^respond$/iu;
const WRITTEN_BY_VISITORS = wordsIn('review reviews reviewbody comment commenttext');
const COMMENT = /^https?:\/\/schema\.org\/comment$/u;
const REVIEW = /^https?:\/\/schema\.org\/(?:user)?review$/u;
/** The names that programs for shops and websites give to the same. All of these are in this list. */
const COMMENT_PROGRAMS =
  /^(?:disqus_thread|fb-comments|woocommerce-reviews|shopify-product-reviews|(?:grw|jdgm|loox|rplg|spr|stamped|ti-widget|trustpilot|yotpo)(?:$|-).*)$/iu;
const COOKIE_NOTICE =
  /^(?!has-|no-|with-).*(?:cookies?[-_]?(?:bar|banner|notice|consent|popup|modal|law)|(?:consent|gdpr)[-_]?(?:bar|banner|popup|modal))|^(?:(?:cybot)?cookiebot|onetrust|iubenda|cky-|moove_gdpr|didomi-)|^(?:cc-(?:banner|window|main)|klaro|osano-cm|qc-cmp2|termly|truste|usercentrics)(?:$|[-_])/iu;
/** What a form or a shop says after somebody did something. */
const REPLY =
  /^(?:form|field|input)?[-_]?(?:error|invalid)(?:[-_](?:message|feedback|text))?$|^woocommerce-(?:error|info|message|notices-wrapper)$|^cart-empty$|(?:^|[-_])(?:toast|snackbar)(?:$|[-_])/iu;
const NOT_THE_OWNER = [COMMENTS, COMMENT_PROGRAMS, COOKIE_NOTICE, REPLY];
/** The link for keyboards that jumps over the menu. */
const JUMP =
  /(?:^|[-_#])skip(?:$|[-_]|link|nav|to)|^#(?:(?:site|page|main|primary)[-_]?)?(?:main|content|continut|primary)$/iu;

/** Notices, comments and hidden parts. Those that something opens stay, such as an answer below its question. */
export function isSkipped(element: Element, opened: ReadonlySet<Element>): boolean {
  return (
    isCode(element) ||
    NEVER.has(element.tagName) ||
    isStruck(element) ||
    ROLES.has(roleOf(element)) ||
    isWindow(element) ||
    isForWhoFillsIn(element) ||
    isByVisitors(element) ||
    isOnlyPressed(element) ||
    (isHidden(element) && !opened.has(element))
  );
}

/** The names of the fields, and what the form answers. What somebody can choose at a price is an offer for everybody. */
function isForWhoFillsIn(element: Element): boolean {
  const { tagName } = element;
  if (tagName === 'select') {
    return !isPriced(element);
  }
  if (tagName === 'option') {
    // "Choose one".
    return attribute(element, 'value') === '' && !isPriced(element);
  }
  const isForThem = tagName === 'label' ? !isPriced(element) : ANSWERS.has(roleOf(element));
  return isForThem && aroundOf(element).some((one) => one.tagName === 'form');
}

/** In letters. A choice has a short name. */
const SHORT = 200;
/** Some shops and restaurants put all that they say of a product into its button. */
const LONG = 2000;

/** Also when only some of the options in it have prices. What is free is said beside them. */
function isPriced(choice: Element): boolean {
  const { words, options } = ownOf(choice, SHORT);
  return isOffer(words) || options.some((option) => isOffer(ownOf(option, SHORT).words));
}

/** What does not belong to another choice in it. More than `most` letters are none. */
function ownOf(choice: Element, most: number): { words: string; options: Element[] } {
  let words = '';
  const options: Element[] = [];
  const waiting = choice.childNodes.toReversed();
  for (let node = waiting.pop(); node; node = waiting.pop()) {
    if (isText(node)) {
      words += words.length > most ? '' : node.value.replaceAll(/\s+/gu, ' ');
    } else if (isElement(node) && node.tagName === 'option') {
      options.push(node);
    } else if (isElement(node) && node.tagName !== 'label') {
      for (const child of node.childNodes.toReversed()) {
        waiting.push(child);
      }
    }
  }
  return { words: words.length > most ? '' : words, options };
}

function isByVisitors(element: Element): boolean {
  return isCalledSo(element) || (isReview(element) && !hasTitle(element));
}

function isCalledSo(element: Element): boolean {
  return (
    [...smallListIn(element, 'itemprop')].some((property) => WRITTEN_BY_VISITORS.has(property)) ||
    isOfType(element, COMMENT) ||
    namesOf(element).some((name) => NOT_THE_OWNER.some((pattern) => pattern.test(name)))
  );
}

function isReview(element: Element): boolean {
  return isOfType(element, REVIEW);
}

function isOfType(element: Element, wanted: RegExp): boolean {
  return [...smallListIn(element, 'itemtype')].some((type) => wanted.test(type));
}

/** Then the page is a review itself, which the owner of the website wrote. What is in a review in it is not its title. */
function hasTitle(review: Element): boolean {
  return elementsIn(review, isAnother).some(({ tagName }) => tagName === 'h1');
}

function isAnother(element: Element): boolean {
  return isCalledSo(element) || isReview(element);
}

function isStruck(element: Element): boolean {
  return STRUCK_NAMES.has(element.tagName) || STRUCK.test(attribute(element, 'style') ?? '');
}

/** It does something, and opens nothing with a text. Many shops write the price on the button that buys. */
function isOnlyPressed(element: Element): boolean {
  const href = hrefOf(element);
  const isJump =
    href.startsWith('#') && [href, ...namesOf(element)].some((name) => JUMP.test(name));
  const isButton = element.tagName === 'button' && !isPriceTag(ownOf(element, LONG).words);
  return (isJump || isButton) && !isOpener(element);
}

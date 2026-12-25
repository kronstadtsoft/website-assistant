// What opens another part of a page, such as a question its answer, or a tab what stands behind it.
import {
  attribute,
  childrenOf,
  type Element,
  elementsIn,
  hrefOf,
  isCode,
  isInMenu,
  listIn,
  MOST_DEPTH,
  roleOf,
  wordsIn,
} from './elements.ts';

/** Attributes that name the part. */
const NAMES = ['aria-controls', 'data-target', 'data-bs-target'];
const TOGGLES = ['data-toggle', 'data-bs-toggle'];
const STATES = ['aria-expanded', 'aria-selected'];
const TABS = wordsIn('tab pill');
const PRESSED = wordsIn('button a');
/** A button stands so deep in its heading, at most. */
const MOST_AROUND = 3;

export interface Openers {
  /** What people see, by what they press for it. */
  opens: ReadonlyMap<Element, Element[]>;
  opened: ReadonlySet<Element>;
}

/**
 * What visitors can open. What stands in a part that is left out opens nothing, and in a menu only the tabs do. Whether a
 * part is left out can depend on what is opened by then.
 */
export function openersIn(
  page: Element,
  isSkipped: (element: Element, opened: ReadonlySet<Element>) => boolean,
): Openers {
  const places = placesIn(page);
  const opens = new Map<Element, Element[]>();
  const opened = new Set<Element>();
  const closed = new Set<Element>();
  const waiting = [{ element: page, depth: 1 }];
  for (let place = waiting.pop(); place; place = waiting.pop()) {
    const { element, depth } = place;
    const parts = opensOf(element, places);
    if (parts.length > 0) {
      opens.set(element, parts);
    }
    // Many can open the same part, and only the first one can change whether it is left out.
    const again = parts.filter((part) => closed.has(part) && !opened.has(part));
    for (const part of parts) {
      opened.add(part);
    }
    const children = depth < MOST_DEPTH ? childrenOf(element) : [];
    for (const part of [...children, ...again]) {
      if (isSkipped(part, opened)) {
        closed.add(part);
      } else {
        closed.delete(part);
        waiting.push({ element: part, depth: depth + 1 });
      }
    }
  }
  return { opens, opened };
}

/** What is needed to find a part of a page. */
interface Places {
  /** The first one with each identifier. */
  byId: ReadonlyMap<string, Element>;
  /** What stands behind an element in the same parent. Between the two there can be a script. */
  next: ReadonlyMap<Element, Element | undefined>;
}

function placesIn(page: Element): Places {
  const all = elementsIn(page);
  const ids = all.map((element): [string, Element] => [attribute(element, 'id') ?? '', element]);
  const pairs = [page, ...all].flatMap((parent) => {
    const children = childrenOf(parent).filter((child) => !isCode(child));
    return children.map((child, index): [Element, Element | undefined] => [
      child,
      children[index + 1],
    ]);
  });
  return { byId: new Map(ids.toReversed()), next: new Map(pairs) };
}

/** Whether people press it to see more. */
export function isOpener(element: Element): boolean {
  return isSummary(element) || idsIn(element).length > 0 || opensNext(element);
}

export function isTab(element: Element): boolean {
  return (
    roleOf(element) === 'tab' || TOGGLES.some((name) => TABS.has(attribute(element, name) ?? ''))
  );
}

/** Whether it surely shows what it names, also when that can be seen already. A button that moves a gallery does not. */
export function isSwitch(element: Element): boolean {
  return (
    isSummary(element) ||
    isTab(element) ||
    [...TOGGLES, ...STATES].some((name) => attribute(element, name) !== undefined)
  );
}

/** What visitors open with it. Of what is in a menu, only the tabs count. */
function opensOf(element: Element, places: Places): Element[] {
  const named = namedBy(element, places);
  return named.length > 0 && isInMenu(element) && !isTab(element) ? [] : named;
}

/** What it names, or what stands behind it. */
function namedBy(element: Element, { byId, next }: Places): Element[] {
  if (isSummary(element)) {
    const { parentNode } = element;
    return parentNode && 'tagName' in parentNode ? [parentNode] : [];
  }
  const named = new Set(idsIn(element).flatMap((id) => byId.get(id) ?? []));
  return opensNext(element) ? nextTo(element, next) : [...named];
}

function isSummary({ tagName, parentNode }: Element): boolean {
  return tagName === 'summary' && parentNode?.nodeName === 'details';
}

/** A plain link to a part of the page says nothing about whether it is shown. */
function idsIn(element: Element): string[] {
  const href = hrefOf(element);
  return [
    ...NAMES.flatMap((name) => listIn(element, name)),
    href.startsWith('#') && isSwitch(element) ? href : '',
  ]
    .map((id) => id.replace(/^#/u, ''))
    .filter((id) => id !== '');
}

/** Some buttons do not name what they open. It is most often what follows. */
function opensNext(element: Element): boolean {
  return (
    element.tagName === 'button' &&
    attribute(element, 'aria-expanded') !== undefined &&
    attribute(element, 'aria-haspopup') === undefined &&
    idsIn(element).length === 0
  );
}

/** The next part after a button, or after the heading that has nothing else in it. */
function nextTo(button: Element, next: Places['next']): Element[] {
  let place = button;
  for (let around = 0; around < MOST_AROUND; around += 1) {
    const found = next.get(place);
    if (found) {
      return PRESSED.has(found.tagName) ? [] : [found];
    }
    const { parentNode } = place;
    // Whoever is the last of several stands below the others, and opens none of them.
    if (!parentNode || !('tagName' in parentNode) || !isFirst(place, parentNode)) {
      return [];
    }
    place = parentNode;
  }
  return [];
}

function isFirst(element: Element, parent: Element): boolean {
  return parent.childNodes.find((node) => 'tagName' in node) === element;
}

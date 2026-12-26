// The chat as a part of a page: `<website-assistant></website-assistant>`. An element of our own, so that the browser says
// when a page has one, also when the page adds it later.
import { wantsCalm } from '../motion.ts';
import type { Assistant } from './assistant.ts';
import { createChatArea } from './chat-area.ts';
import { stylesOf } from './host.ts';
import type { Place } from './places.ts';
import type { Settings } from './settings.ts';
import { themeOfPage } from './theme.ts';

const NAME = 'website-assistant';
/** The chat starts to load when it is this near to what the visitor sees. */
const NEAR = '400px';
/** The smallest part of it that counts. So the browser says also when an accordion closes and leaves no part of it. */
const PART = 0.001;

export function definePlace(settings: Settings, assistant: Assistant): void {
  class PlaceElement extends HTMLElement implements Place {
    readonly #area;
    readonly #watcher;
    /** Its size says also when the page shows it or hides it. */
    readonly #sizes = new ResizeObserver(() => assistant.placeChanged(this));
    /** What had the focus when somebody asked for a chat that was not there yet. */
    #left: Element | null = null;

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      const box = document.createElement('div');
      box.className = 'place';
      root.adoptedStyleSheets = [stylesOf(settings.look)];
      root.append(box);
      this.#area = createChatArea(box, settings, {
        where: 'page',
        ready: () => {
          // Who went on to something else on the page is left alone.
          if (this.#left && this.#left === document.activeElement) {
            this.#area.focus();
          }
          this.#left = null;
        },
      });
      this.#watcher = new IntersectionObserver(
        (entries) => {
          if (entries.some(({ isIntersecting }) => isIntersecting)) {
            this.#load();
          }
          // What `<details>` hides keeps its size.
          assistant.placeChanged(this);
        },
        { rootMargin: NEAR, threshold: [0, PART] },
      );
    }

    connectedCallback(): void {
      this.#area.reset();
      this.#watcher.observe(this);
      this.#sizes.observe(this);
      assistant.placeChanged(this);
    }

    disconnectedCallback(): void {
      this.#watcher.disconnect();
      this.#sizes.disconnect();
      this.#area.reset();
      this.#left = null;
      assistant.placeChanged(this);
    }

    #load(): void {
      this.#area.load(settings.theme ?? themeOfPage());
    }

    isShown(): boolean {
      return this.checkVisibility({ visibilityProperty: true }) && !isInClosedBox(this);
    }

    open(): void {
      this.#load();
      this.scrollIntoView({ block: 'center', behavior: wantsCalm() ? 'auto' : 'smooth' });
      if (this.#area.isReady()) {
        this.#area.focus();
      } else {
        this.#left = document.activeElement;
      }
    }

    ask(question: string): void {
      this.#area.ask(question);
    }
  }
  customElements.define(NAME, PlaceElement);
}

/** Many accordions close by taking away the height of a box. What is in the box keeps its own. */
function isInClosedBox({ parentElement: box }: Element): boolean {
  // What the body hides is for the whole page, however high the body is.
  if (!box || box === document.body) {
    return false;
  }
  const isClosed = box.clientHeight === 0 && getComputedStyle(box).overflowY !== 'visible';
  return isClosed || isInClosedBox(box);
}

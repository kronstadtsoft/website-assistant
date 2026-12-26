// The chat as a part of a page: `<website-assistant></website-assistant>`. An element of our own, so that the browser says
// when a page has one, also when the page adds it later.
import { wantsCalm } from '../motion.ts';
import type { Assistant } from './assistant.ts';
import { createChatArea } from './chat-area.ts';
import { stylesOf } from './host.ts';
import type { Settings } from './settings.ts';
import { themeOfPage } from './theme.ts';

const NAME = 'website-assistant';
/** The chat starts to load when it is this near to what the visitor sees. */
const NEAR = '400px';

export interface Place {
  /** Goes there, and puts the focus into the chat. */
  open: () => void;
  ask: (question: string) => void;
}

export function definePlace(settings: Settings, assistant: Assistant): void {
  class PlaceElement extends HTMLElement implements Place {
    readonly #area;
    readonly #watcher;

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      const box = document.createElement('div');
      box.className = 'place';
      root.adoptedStyleSheets = [stylesOf(settings.look)];
      root.append(box);
      this.#area = createChatArea(box, settings, { where: 'page' });
      this.#watcher = new IntersectionObserver(
        (entries) => {
          if (entries.some(({ isIntersecting }) => isIntersecting)) {
            this.#load();
          }
        },
        { rootMargin: NEAR },
      );
    }

    connectedCallback(): void {
      this.#area.reset();
      this.#watcher.observe(this);
      assistant.moveInto(this);
    }

    disconnectedCallback(): void {
      this.#watcher.disconnect();
      this.#area.reset();
      assistant.moveOutOf(this);
    }

    #load(): void {
      this.#area.load(settings.theme ?? themeOfPage());
    }

    open(): void {
      this.#load();
      this.scrollIntoView({ block: 'center', behavior: wantsCalm() ? 'auto' : 'smooth' });
      this.#area.focus();
    }

    ask(question: string): void {
      this.#area.ask(question);
    }
  }
  customElements.define(NAME, PlaceElement);
}

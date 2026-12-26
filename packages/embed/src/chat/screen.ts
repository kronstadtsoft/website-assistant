// The focus, and what part of the conversation is in view. Drawing the state does not take care of these.
import { wantsCalm } from '../motion.ts';
import { land, takeOff } from './flight.ts';
import { isFramed, tellHostPage } from './host-page.ts';
import { isWriting } from './writing.ts';

export interface Screen {
  /** The chat is drawn for the first time. From now on, `scrolled` runs each time that the list moves. */
  start: (scrolled: () => void) => void;
  /** Ready to write, or on a phone ready to read. */
  focus: () => void;
  /** Who writes gets into the field, also on a tablet with a keyboard. Whatever else has the focus keeps it. */
  pressed: (event: KeyboardEvent) => void;
  /** Back to the button of the menu. */
  focusMenu: () => void;
  /** The same as `focus`, but only when the button that had the focus is gone. */
  recoverFocus: () => void;
  /** A question is about to be sent, from the field or from a suggestion. */
  leave: (question: string) => void;
  /** A question was just sent. It goes to the top, and on a phone the keyboard goes away. */
  follow: (id: string) => void;
  /** Whether the visitor has stayed with this question since then. */
  isFollowing: (id: string) => boolean;
  isInView: (id: string) => boolean;
  /** Brings a question to the top. */
  show: (id: string) => void;
}

/** On a phone the keyboard would cover the answer, so nothing puts the cursor in the field by itself. */
export const isTouch = matchMedia('(pointer:coarse)').matches;
/** What a visitor does to scroll. The list also scrolls by itself, so the scrolling alone says nothing. */
const SCROLLING_BY_HAND = ['wheel', 'touchmove', 'pointerdown', 'keydown'];

let hasScrolled = false;

export const screen: Screen = {
  start(scrolled) {
    const log = find('main');
    log?.addEventListener('scroll', scrolled);
    for (const name of SCROLLING_BY_HAND) {
      log?.addEventListener(name, noteScrolling, { passive: true });
    }
    if (find('.turn')) {
      log?.scrollTo(0, log.scrollHeight);
    }
    if (isFramed) {
      tellHostPage('ready');
    } else {
      screen.focus();
    }
  },
  focus: () => find(isTouch ? 'main' : 'textarea')?.focus({ preventScroll: true }),
  pressed(event) {
    const { activeElement, body } = document;
    const isFree = activeElement === body || activeElement === find('main');
    if (isFree && isWriting(event)) {
      find('textarea')?.focus({ preventScroll: true });
    }
  },
  focusMenu: () => find('.more button')?.focus(),
  recoverFocus() {
    // Who went on working elsewhere, also on the site itself, is left alone.
    if (document.hasFocus() && document.activeElement === document.body) {
      screen.focus();
    }
  },
  leave: takeOff,
  follow(id) {
    const question = turnOf(id)?.querySelector('.question');
    if (question) {
      land(question);
    }
    if (isTouch) {
      find('textarea')?.blur();
    } else {
      screen.focus();
    }
    hasScrolled = false;
    screen.show(id);
  },
  isFollowing: (id) => !hasScrolled || screen.isInView(id),
  isInView(id) {
    const log = find('main');
    const turn = turnOf(id);
    return (
      log !== null &&
      turn !== null &&
      turn.offsetTop < log.scrollTop + log.clientHeight &&
      turn.offsetTop + turn.offsetHeight > log.scrollTop
    );
  },
  show(id) {
    // A closed window has no sizes and does not draw. So this waits until the visitor opens it again.
    requestAnimationFrame(() => {
      // Only the list moves, never the page around it.
      find('main')?.scrollTo({
        top: turnOf(id)?.offsetTop ?? 0,
        behavior: wantsCalm() ? 'auto' : 'smooth',
      });
    });
  },
};

function find(selector: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(selector);
}

function turnOf(id: string): HTMLElement | null {
  return find(`#${CSS.escape(id)}`);
}

function noteScrolling(): void {
  hasScrolled = true;
}

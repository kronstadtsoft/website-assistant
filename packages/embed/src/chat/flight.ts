// A question goes from where it was pressed or written to its place in the conversation, so nobody has to look for it.
import { wantsCalm } from '../motion.ts';

const FLIGHT_MS = 650;

let start: DOMRect | null = null;

/** Right before the question is drawn in its place. */
export function takeOff(question: string): void {
  const suggestions = [...document.querySelectorAll('.suggestion')];
  const from =
    suggestions.find((suggestion) => suggestion.textContent === question) ??
    document.querySelector('.field');
  start = from?.getBoundingClientRect() ?? null;
}

/** Right after. */
export function land(question: Element): void {
  if (start && !wantsCalm()) {
    const place = question.getBoundingClientRect();
    const across = start.left - place.left;
    const down = start.top - place.top;
    question.animate([{ transform: `translate(${across}px,${down}px)` }, { transform: 'none' }], {
      duration: FLIGHT_MS,
      easing: getComputedStyle(question).getPropertyValue('--spring'),
    });
  }
  start = null;
}

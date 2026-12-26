// The button grows into the window, so that nobody has to wonder where the window came from.
import { wantsCalm } from '../motion.ts';

const GROWTH: KeyframeAnimationOptions = {
  duration: 480,
  easing: 'cubic-bezier(0.2,0.9,0.2,1)',
};
/** Around the window, so that its shadow is there too. */
const ALL = 'inset(-96px round 96px)';

/** Right after the window is shown, and before the button is hidden. Without a button, it grows out of its corner. */
export function growFrom(button: HTMLElement | null, element: HTMLElement): void {
  if (wantsCalm() || button?.hidden === true) {
    return;
  }
  const start = button ? placeIn(element, button) : 'inset(100% 0 0 100% round 32px)';
  // `loader.css` lets it go back there.
  element.style.setProperty('--start', start);
  element.animate({ clipPath: [start, ALL] }, GROWTH);
  element.animate({ opacity: [1, 0] }, { ...GROWTH, pseudoElement: '::after' });
}

function placeIn(element: HTMLElement, button: HTMLElement): string {
  const around = element.getBoundingClientRect();
  const { top, right, bottom, left, height } = button.getBoundingClientRect();
  const sides = [
    top - around.top,
    around.right - right,
    around.bottom - bottom,
    left - around.left,
  ];
  return `inset(${sides.map((side) => `${side}px`).join(' ')} round ${height / 2}px)`;
}

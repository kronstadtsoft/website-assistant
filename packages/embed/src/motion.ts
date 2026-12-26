/** Whether somebody asked their device for less motion. The style sheets ask the same. */
export function wantsCalm(): boolean {
  return matchMedia('(prefers-reduced-motion:reduce)').matches;
}

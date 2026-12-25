// How WCAG 2 measures how light a colour is.
const RED = 0.2126;
const GREEN = 0.7152;
const BLUE = 0.0722;
/** The curve from the number in a file to an amount of light (sRGB). */
const DARKEST = 0.04045;
const SLOPE = 12.92;
const OFFSET = 0.055;
const POWER = 2.4;
const MAX = 255;
const HEX = 16;
/** Up to this much light, white has the better contrast: √(1.05 × 0.05) − 0.05. */
const DARK_UP_TO = 0.1791287847;

/** Black or white, whichever is easier to read on a colour such as `#1b4332`. One of them always reaches 4.5 to 1. */
export function textColorOn(background: string): '#000000' | '#ffffff' {
  let light = 0;
  for (const [index, weight] of [RED, GREEN, BLUE].entries()) {
    const start = 1 + index * 2;
    const value = Number.parseInt(background.slice(start, start + 2), HEX) / MAX;
    light +=
      weight * (value <= DARKEST ? value / SLOPE : ((value + OFFSET) / (1 + OFFSET)) ** POWER);
  }
  return light <= DARK_UP_TO ? '#ffffff' : '#000000';
}

import type { Theme } from './settings.ts';

/** Alpha goes from 0, see-through, to 1. The others go up to 255. */
export type Color = [alpha: number, red: number, green: number, blue: number];

const MAX = 255;
const HALF = 0.5;
/** How much each part adds to how bright a colour looks. */
const RED = 0.299;
const GREEN = 0.587;
const BLUE = 0.114;
const DARK_BELOW = 100;

/** The chat is dark only on a dark page, whatever the visitor's computer prefers. */
export function themeOfPage(): Theme {
  const { backgroundColor, colorScheme } = getComputedStyle(document.documentElement);
  const colors = [getComputedStyle(document.body).backgroundColor, backgroundColor];
  const isDark = isDarkScheme(colorScheme, matchMedia('(prefers-color-scheme:dark)').matches);
  return themeOfColors(colors.map((color) => rgbIn(color) ?? drawn(color))) ?? themeWhen(isDark);
}

/** For a page without a background of its own. A page that can be both follows the visitor's computer. */
export function isDarkScheme(colorScheme: string, prefersDark: boolean): boolean {
  const schemes = colorScheme.split(' ');
  return schemes.includes('dark') && (prefersDark || !schemes.includes('light'));
}

/** The first background that is not see-through decides. */
export function themeOfColors(colors: Color[]): Theme | null {
  const color = colors.find(([alpha]) => alpha > HALF);
  if (!color) {
    return null;
  }
  const [, red, green, blue] = color;
  return themeWhen(RED * red + GREEN * green + BLUE * blue < DARK_BELOW);
}

function themeWhen(isDark: boolean): Theme {
  return isDark ? 'dark' : 'light';
}

/** Browsers mostly write a colour as `rgb()`. Null for the newer notations, such as `oklch()`. */
export function rgbIn(text: string): Color | null {
  if (!/^rgba?\(/u.test(text)) {
    return null;
  }
  const [red = 0, green = 0, blue = 0, alpha = 1] = Array.from(
    text.match(/[\d.]+/gu) ?? [],
    Number,
  );
  return [alpha, red, green, blue];
}

/** For the notations that we do not read: draws one pixel and looks at it. */
function drawn(text: string): Color {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) {
    return [0, 0, 0, 0];
  }
  context.fillStyle = text;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
  return [alpha / MAX, red, green, blue];
}

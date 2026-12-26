// The colours that are made from the few that somebody chose, so that everything can be read whatever they chose.

export interface Colors {
  /** What can be pressed to ask. */
  accent: string;
  /** The background. */
  paper: string;
  /** The words on it. */
  ink: string;
}
export interface Palette extends Colors {
  /** Words on the accent, and on the two colours beside it. */
  on: string;
  /** The accent with a light on it, and in its shadow. */
  bright: string;
  deep: string;
  /** Behind something that can be pressed, and while it is pressed. */
  shade: string;
  press: string;
  /** Around the field. */
  edge: string;
  soft: string;
  wrong: string;
  /** Around what has the focus. */
  ring: string;
}

/** The least contrast of words, and of what shows where a field is (WCAG 2, level AA). */
export const READABLE = 4.5;
const VISIBLE = 3;
/** The least contrast of white on the background of a dark chat. */
const DARK = 17;
const BLACK = '#000000';
const WHITE = '#ffffff';
const DARK_RED = '#b3261e';
const LIGHT_RED = '#ffb4ab';

/** How much of the other colour is in it, where nothing asks for more or less. */
const PART = {
  tone: 0.55,
  press: 0.12,
  shade: 0.5,
  soft: 0.3,
  edge: 0.4,
  dimmed: 0.07,
  bright: 0.42,
  white: 0.25,
  deep: 0.3,
};
/** The colour wheel in sixths: red is at 0, yellow at 1, green at 2 and blue at 4. */
/** The colour of the sun. Yellow itself looks green as soon as it is darker. */
const GOLD = 0.8;
/** From here on, a colour is more green than yellow. */
const LIME = 1.25;
/** How far the colours beside the accent are from it. */
const TURN = 0.43;
const RED_TO_GREEN = 2;
const GREEN_TO_BLUE = 4;
const HALF = 3;
const ROUND = 6;
const STEP = 0.05;

const RED = { start: 1, light: 0.2126 };
const GREEN = { start: 3, light: 0.7152 };
const BLUE = { start: 5, light: 0.0722 };
const PARTS = [RED, GREEN, BLUE];
/** The curve from the number in a file to an amount of light (sRGB). */
const DARKEST = 0.04045;
const SLOPE = 12.92;
const OFFSET = 0.055;
const POWER = 2.4;
/** Light that comes from the room (WCAG 2). */
const ROOM = 0.05;
const MAX = 255;
const HEX = 16;

export function paletteOf({ accent, paper, ink }: Colors): Palette {
  const isBehindInk = (one: string): boolean => contrast(one, ink) >= READABLE;
  // A little of the accent is in it, so that a grey surface is never next to a colour that it does not fit.
  const tone = mix(ink, accent, PART.tone);
  const press = mixUntil(isBehindInk, { from: mix(paper, tone, PART.press), to: paper });
  const shade = mixUntil(isBehindInk, { from: mix(paper, press, PART.shade), to: paper });
  const isReadable = (one: string): boolean =>
    [paper, shade, press].every((surface) => contrast(one, surface) >= READABLE);
  const red = contrast(paper, DARK_RED) > contrast(paper, LIGHT_RED) ? DARK_RED : LIGHT_RED;
  const on = contrast(accent, WHITE) >= contrast(accent, BLACK) ? WHITE : BLACK;
  const withReadable = (from: string): string =>
    mixUntil((one) => contrast(one, on) >= READABLE, { from, to: accent });
  const lit = turned(accent, inSun);
  return {
    accent,
    on,
    bright: withReadable(mix(lit, mix(fullOf(lit), WHITE, PART.white), PART.bright)),
    deep: withReadable(mix(turned(accent, inShadow), BLACK, PART.deep)),
    paper,
    shade,
    press,
    edge: mixUntil((one) => contrast(one, paper) >= VISIBLE, {
      from: mix(paper, ink, PART.edge),
      to: ink,
    }),
    ink,
    soft: mixUntil(isReadable, { from: mix(ink, paper, PART.soft), to: ink }),
    wrong: mixUntil(isReadable, { from: red, to: ink }),
    ring: mixUntil((one) => contrast(one, paper) >= VISIBLE, { from: accent, to: ink }),
  };
}

/** The same look in the dark. Colours that are dark already stay as they are. */
export function darkOf({ accent, paper, ink }: Colors): Colors {
  if (contrast(paper, WHITE) > contrast(ink, WHITE)) {
    return { accent, paper, ink };
  }
  const night = mixUntil((one) => contrast(one, WHITE) >= DARK, { from: ink, to: BLACK });
  return {
    accent: mixUntil((one) => contrast(one, night) >= VISIBLE, { from: accent, to: WHITE }),
    paper: night,
    ink: mixUntil((one) => contrast(one, night) >= READABLE, {
      from: mix(paper, night, PART.dimmed),
      to: WHITE,
    }),
  };
}

/** From 1, the same, to 21, black on white. */
export function contrast(one: string, other: string): number {
  const lights = [lightOf(one), lightOf(other)];
  return (Math.max(...lights) + ROOM) / (Math.min(...lights) + ROOM);
}

function lightOf(color: string): number {
  let sum = 0;
  for (const { start, light } of PARTS) {
    const value = partOf(color, start) / MAX;
    sum += light * (value <= DARKEST ? value / SLOPE : ((value + OFFSET) / (1 + OFFSET)) ** POWER);
  }
  return sum;
}

/** `from`, with as much of `to` as it takes. */
function mixUntil(isGood: (color: string) => boolean, { from, to }: Ends): string {
  let color = from;
  for (let part = STEP; part < 1 && !isGood(color); part += STEP) {
    color = mix(from, to, part);
  }
  return isGood(color) ? color : to;
}
interface Ends {
  from: string;
  to: string;
}

function mix(one: string, other: string, part: number): string {
  return hexOf(
    PARTS.map(({ start }) => partOf(one, start) * (1 - part) + partOf(other, start) * part),
  );
}

/** Nearer to gold, and not past it. */
function inSun(place: number): number {
  const isBeyond = place > GOLD && place <= GREEN_TO_BLUE;
  const way = isBeyond ? place - GOLD : (GOLD - place + ROUND) % ROUND;
  const step = Math.min(TURN, way);
  return isBeyond ? place - step : place + step;
}

/** Nearer to blue. Yellow goes there by way of red, because a green shadow makes it look ill. */
function inShadow(place: number): number {
  return place > LIME && place <= GREEN_TO_BLUE ? place + TURN : place - TURN;
}

/** The same colour at another place on the wheel. */
function turned(color: string, move: (place: number) => number): string {
  const parts = PARTS.map(({ start }) => partOf(color, start) / MAX);
  const [red = 0, green = 0, blue = 0] = parts;
  const most = Math.max(...parts);
  const range = most - Math.min(...parts);
  if (range === 0) {
    return color;
  }
  const sixth = new Map([
    [blue, GREEN_TO_BLUE + (red - green) / range],
    [green, RED_TO_GREEN + (blue - red) / range],
    [red, (green - blue) / range],
  ]);
  const turn = move(sixth.get(most) ?? 0);
  const wheel = [turn, turn - RED_TO_GREEN, turn - GREEN_TO_BLUE].map((place) => {
    const away = Math.abs(((((place + HALF) % ROUND) + ROUND) % ROUND) - HALF);
    return most - range * Math.min(1, Math.max(0, away - 1));
  });
  return hexOf(wheel.map((part) => part * MAX));
}

/** As strong as this colour can be. */
function fullOf(color: string): string {
  const parts = PARTS.map(({ start }) => partOf(color, start));
  const most = Math.max(...parts);
  return most === 0 ? WHITE : hexOf(parts.map((part) => (part / most) * MAX));
}

function hexOf(parts: number[]): string {
  return `#${parts.map((part) => Math.round(part).toString(HEX).padStart(2, '0')).join('')}`;
}

function partOf(color: string, start: number): number {
  return Number.parseInt(color.slice(start, start + 2), HEX);
}

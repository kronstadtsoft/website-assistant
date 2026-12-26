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
  /** Words on the accent. */
  on: string;
  /** Behind something that can be pressed, and while it is pressed. */
  shade: string;
  press: string;
  /** Around the field. */
  edge: string;
  soft: string;
  wrong: string;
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
const PART = { press: 0.11, shade: 0.5, soft: 0.3, edge: 0.4, dimmed: 0.07 };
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
  const press = mixUntil(isBehindInk, { from: mix(paper, ink, PART.press), to: paper });
  const shade = mixUntil(isBehindInk, { from: mix(paper, press, PART.shade), to: paper });
  const isReadable = (one: string): boolean =>
    [paper, shade, press].every((surface) => contrast(one, surface) >= READABLE);
  const red = contrast(paper, DARK_RED) > contrast(paper, LIGHT_RED) ? DARK_RED : LIGHT_RED;
  return {
    accent,
    on: contrast(accent, WHITE) >= contrast(accent, BLACK) ? WHITE : BLACK,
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
  const mixed = PARTS.map(({ start }) =>
    Math.round(partOf(one, start) * (1 - part) + partOf(other, start) * part)
      .toString(HEX)
      .padStart(2, '0'),
  );
  return `#${mixed.join('')}`;
}

function partOf(color: string, start: number): number {
  return Number.parseInt(color.slice(start, start + 2), HEX);
}

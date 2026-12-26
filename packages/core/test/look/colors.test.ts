import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK } from '../../src/look/choices.ts';
import { type Colors, contrast, darkOf, type Palette, paletteOf } from '../../src/look/colors.ts';

/** Every step is a possible value of red, green or blue. */
const STEPS = [0, 40, 80, 120, 160, 200, 255];
const ALL = STEPS.flatMap((red) =>
  STEPS.flatMap((green) => STEPS.map((blue) => hexOf([red, green, blue]))),
);
/** Every pair of these that somebody may choose, each with another accent. */
const CHOSEN: Colors[] = ALL.flatMap((paper, index) =>
  ALL.filter((ink) => contrastOf(paper, ink) >= 4.5).map((ink, other) => ({
    accent: ALL[(index + other) % ALL.length] ?? '',
    paper,
    ink,
  })),
);
/** This takes far longer than to look at them, so it is done once. */
const PALETTES: Palette[] = CHOSEN.map((colors) => paletteOf(colors));
const NIGHTS: Colors[] = CHOSEN.map((colors) => darkOf(colors));

function hexOf(parts: number[]): string {
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

/** The formula of WCAG 2, written out once more so that a mistake in the code does not hide here. */
function lightOf(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastOf(one: string, other: string): number {
  const lights = [lightOf(one), lightOf(other)];
  return (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05);
}

/** The worst contrast of what stands on what, whatever somebody chose. */
function worst<Made>(all: Made[], of: (one: Made) => [string, string][]): number {
  let least = 21;
  for (const made of all) {
    least = Math.min(least, ...of(made).map(([one, other]) => contrastOf(one, other)));
  }
  return least;
}

describe('the colours of a look', () => {
  it('are compared as WCAG 2 says', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrast('#1b4332', '#1b4332')).toBe(1);
  });

  it('can always be read, on every surface', () => {
    expect(CHOSEN.length).toBeGreaterThan(19_000);
    const least = worst(PALETTES, ({ accent, on, paper, shade, press, ink, soft, wrong }) => [
      [on, accent],
      ...[paper, shade, press].flatMap((surface): [string, string][] => [
        [ink, surface],
        [soft, surface],
        [wrong, surface],
      ]),
    ]);
    expect(least).toBeGreaterThanOrEqual(4.5);
  });

  it('can be read on the lights of the accent', () => {
    const least = worst(PALETTES, ({ on, bright, deep }) => [
      [on, bright],
      [on, deep],
    ]);
    expect(least).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['green gets a warmer light and a colder shadow', '#1b4332', '#41824f', '#132f2f'],
    ['amber stays golden', '#e0a83a', '#edce51', '#b1622e'],
    ['yellow has no green in its shadow', '#ffd60a', '#ffd324', '#bb5a07'],
    ['grey stays grey', '#444444', '#737373', '#303030'],
  ])('%s', (_case, accent, bright, deep) => {
    expect(paletteOf({ ...DEFAULT_LOOK.colors, accent })).toMatchObject({ bright, deep });
  });

  it('always show where the field is, and what has the focus', () => {
    const least = worst(PALETTES, ({ edge, ring, paper }) => [
      [edge, paper],
      [ring, paper],
    ]);
    expect(least).toBeGreaterThanOrEqual(3);
  });

  it('can be read in the dark too, when nobody chose those', () => {
    const least = worst(NIGHTS, ({ paper, ink }) => [[paper, ink]]);
    expect(least).toBeGreaterThanOrEqual(4.5);
  });

  it('get a dark background, and an accent that shows on it', () => {
    const dark = darkOf({ ...DEFAULT_LOOK.colors, accent: '#1b4332' });
    expect(contrastOf(dark.paper, '#ffffff')).toBeGreaterThan(17);
    expect(contrastOf(dark.accent, dark.paper)).toBeGreaterThanOrEqual(3);
    expect(contrastOf(dark.ink, dark.paper)).toBeGreaterThan(12);
  });

  it('stay as they are when they are dark already', () => {
    const night = { accent: '#ffd60a', paper: '#101418', ink: '#f2f2f2' };
    expect(darkOf(night)).toStrictEqual(night);
  });
});

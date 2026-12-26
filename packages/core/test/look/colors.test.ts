import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK } from '../../src/look/choices.ts';
import { type Colors, contrast, darkOf, paletteOf } from '../../src/look/colors.ts';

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

function hexOf(parts: number[]): string {
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

function partsOf(hex: string): string[] {
  return hex.slice(1).match(/../gu) ?? [];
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
function worst(of: (colors: Colors) => [string, string][]): number {
  let least = 21;
  for (const colors of CHOSEN) {
    least = Math.min(least, ...of(colors).map(([one, other]) => contrastOf(one, other)));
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
    const least = worst((colors) => {
      const { accent, on, paper, shade, press, ink, soft, wrong } = paletteOf(colors);
      return [
        [on, accent],
        ...[paper, shade, press].flatMap((surface): [string, string][] => [
          [ink, surface],
          [soft, surface],
          [wrong, surface],
        ]),
      ];
    });
    expect(least).toBeGreaterThanOrEqual(4.5);
  });

  it('can be read on the lights of the accent', () => {
    const least = worst((colors) => {
      const { on, bright, deep } = paletteOf(colors);
      return [
        [on, bright],
        [on, deep],
      ];
    });
    expect(least).toBeGreaterThanOrEqual(4.5);
  });

  it('have a light that is warmer than the accent, and a shadow that is colder', () => {
    const { bright, deep } = paletteOf({ ...DEFAULT_LOOK.colors, accent: '#1b4332' });
    expect([bright, deep]).toStrictEqual(['#41824f', '#132f2f']);
    const grey = paletteOf({ ...DEFAULT_LOOK.colors, accent: '#444444' });
    expect(new Set(partsOf(grey.bright)).size).toBe(1);
  });

  it('always show where the field is, and what has the focus', () => {
    const least = worst((colors) => {
      const { edge, ring, paper } = paletteOf(colors);
      return [
        [edge, paper],
        [ring, paper],
      ];
    });
    expect(least).toBeGreaterThanOrEqual(3);
  });

  it('can be read in the dark too, when nobody chose those', () => {
    const least = worst((colors) => {
      const { paper, ink } = darkOf(colors);
      return [[paper, ink]];
    });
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

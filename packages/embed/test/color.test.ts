import { describe, expect, it } from 'vitest';
import { textColorOn } from '../src/color.ts';

/** Every step is a possible value of red, green or blue. */
const STEPS = Array.from({ length: 18 }, (_step, index) => index * 15);
const COLORS = STEPS.flatMap((red) =>
  STEPS.flatMap((green) => STEPS.map((blue) => hexOf([red, green, blue]))),
);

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

describe(textColorOn, () => {
  it('can be read on any colour, at 4.5 to 1 or better', () => {
    const contrasts = COLORS.map((color) => contrastOf(color, textColorOn(color)));
    expect(COLORS).toHaveLength(5832);
    expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['#1b4332', '#ffffff'],
    ['#000000', '#ffffff'],
    ['#ffffff', '#000000'],
    ['#ffd60a', '#000000'],
  ])('on %s it is %s', (background, text) => {
    expect(textColorOn(background)).toBe(text);
  });
});

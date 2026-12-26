import { describe, expect, it } from 'vitest';
import { type Color, rgbIn, themeOfColors } from '../src/loader/theme.ts';
import { isDarkScheme } from '../src/scheme.ts';

const WHITE: Color = [1, 255, 255, 255];
const BLACK: Color = [1, 0, 0, 0];
const SEE_THROUGH: Color = [0, 0, 0, 0];

describe(rgbIn, () => {
  it.each<[string, Color | null]>([
    ['rgb(18, 23, 31)', [1, 18, 23, 31]],
    ['rgba(0, 0, 0, 0)', SEE_THROUGH],
    ['rgba(255, 255, 255, 0.2)', [0.2, 255, 255, 255]],
    ['rgb(10 20 30 / 0.5)', [0.5, 10, 20, 30]],
    ['oklch(0.2 0.02 250)', null],
    ['color(srgb 1 0 0)', null],
  ])('reads %s', (text, color) => {
    expect(rgbIn(text)).toStrictEqual(color);
  });
});

describe(isDarkScheme, () => {
  it.each([
    ['normal', true, false],
    ['light', true, false],
    ['dark', false, true],
    ['only dark', false, true],
    ['light dark', false, false],
    ['light dark', true, true],
  ])('of a page with "%s", when the computer prefers dark: %s', (scheme, prefersDark, isDark) => {
    expect(isDarkScheme(scheme, prefersDark)).toBe(isDark);
  });
});

describe(themeOfColors, () => {
  it.each<[string, Color[], string | null]>([
    ['light for a white page', [WHITE, BLACK], 'light'],
    ['dark for a black page', [BLACK, WHITE], 'dark'],
    ['dark when a dark page shines through', [SEE_THROUGH, BLACK], 'dark'],
    ['dark when the body hardly covers it', [[0.2, 255, 255, 255], BLACK], 'dark'],
    ['dark for a strong blue', [[1, 0, 0, 255]], 'dark'],
    ['light for a strong green', [[1, 0, 255, 0]], 'light'],
    ['open when nothing has a colour', [SEE_THROUGH, SEE_THROUGH], null],
  ])('is %s', (_case, colors, theme) => {
    expect(themeOfColors(colors)).toBe(theme);
  });
});

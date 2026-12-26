// How the assistant looks. A look says nothing about the site that it is on, so another site can have the same one.
import { z } from 'zod';
import {
  DEFAULT_LOOK,
  FONTS,
  HEADERS,
  ICONS,
  LOOK_SIZES,
  MAX_LOOK,
  MODES,
  QUESTIONS,
  SHAPES,
  SIDES,
} from './choices.ts';
import { contrast, READABLE } from './colors.ts';

const Color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/iu)
  .toLowerCase();
/** The hash of what is in the file. */
export const FileId = z.string().regex(/^[0-9a-f]{64}$/u);
/** It is written into a style sheet. */
const FontName = z
  .string()
  .max(MAX_LOOK.fontName)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u);

const { colors, window, button, offset, ...others } = DEFAULT_LOOK;

function pixels({ min, max }: { min: number; max: number }): z.ZodInt {
  return z.int().min(min).max(max);
}

const UNREADABLE = { path: ['ink'], error: 'cannot be read on this background' };
function isReadable({ paper, ink }: { paper: string; ink: string }): boolean {
  return contrast(paper, ink) >= READABLE;
}
const LightColors = z
  .strictObject({
    /** What can be pressed to ask. */
    accent: Color.default(colors.accent),
    paper: Color.default(colors.paper),
    ink: Color.default(colors.ink),
  })
  .refine(isReadable, UNREADABLE);
const DarkColors = z
  .strictObject({ accent: Color, paper: Color, ink: Color })
  .refine(isReadable, UNREADABLE);

const OwnFont = z.strictObject({
  name: FontName,
  regular: FileId,
  bold: FileId.nullable().default(null),
  /** One file has every weight. */
  isVariable: z.boolean(),
});

/** Whatever is left out has its default, so a look can also be written by hand, or come from an older version. */
export const Look = z.strictObject({
  mode: z.enum(MODES).default(others.mode),
  colors: LightColors.default(colors),
  /** Null: made from the light ones. */
  dark: DarkColors.nullable().default(others.dark),
  font: z.enum(FONTS).default(others.font),
  /** `font` stands in for it until it is loaded. */
  ownFont: OwnFont.nullable().default(others.ownFont),
  textSize: pixels(LOOK_SIZES.text).default(others.textSize),
  /** How round the corners of the window are. The others follow. */
  corners: pixels(LOOK_SIZES.corners).default(others.corners),
  header: z.enum(HEADERS).default(others.header),
  logo: FileId.nullable().default(others.logo),
  /** On dark. Null: the same one. */
  logoDark: FileId.nullable().default(others.logoDark),
  questions: z.enum(QUESTIONS).default(others.questions),
  window: z
    .strictObject({
      width: pixels(LOOK_SIZES.width).default(window.width),
      height: pixels(LOOK_SIZES.height).default(window.height),
    })
    .default(window),
  button: z
    .strictObject({
      shape: z.enum(SHAPES).default(button.shape),
      icon: z.enum(ICONS).default(button.icon),
      /** In place of the icon. */
      picture: FileId.nullable().default(button.picture),
    })
    .default(button),
  side: z.enum(SIDES).default(others.side),
  /** From the corner of the page. */
  offset: z
    .strictObject({
      x: pixels(LOOK_SIZES.offset).default(offset.x),
      y: pixels(LOOK_SIZES.offset).default(offset.y),
    })
    .default(offset),
  /** Comes after all of our own rules. */
  css: z.string().max(MAX_LOOK.css).default(others.css),
});
export type Look = z.infer<typeof Look>;

export function picturesOf({ logo, logoDark, button: { picture } }: Look): string[] {
  return [logo, logoDark, picture].filter((id) => id !== null);
}
export function filesOf(look: Look): string[] {
  return [...new Set([...picturesOf(look), ...fontsOf(look)])];
}
export function fontsOf({ ownFont }: Look): string[] {
  return ownFont ? [ownFont.regular, ownFont.bold].filter((id) => id !== null) : [];
}

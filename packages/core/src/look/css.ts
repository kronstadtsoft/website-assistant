// A look as a style sheet. The chat page and the script on the website have rules of their own, made of these variables.
// What somebody writes in `css` comes last and in no layer, so it is stronger than all of our rules.
import { darkOf, paletteOf } from './colors.ts';
import type { Look } from './look.ts';

/** Fonts that computers and phones already have. The first ones have the letters of every European language. */
const STACKS: Record<Look['font'], string> = {
  system: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
  friendly: 'Seravek,"Avenir Next",Calibri,Ubuntu,sans-serif',
  serif: 'ui-serif,"Iowan Old Style","Palatino Linotype",Cambria,Georgia,serif',
  mono: 'ui-monospace,"SF Mono",Menlo,Consolas,monospace',
};
/** What a browser uses unless its owner wants larger words. */
const USUAL_SIZE = 16;
const PERCENT = 100;

/** For the chat page. `files` is where pictures and fonts are, such as `/files/`. */
export function chatCss(look: Look, files: string): string {
  return `${fontCss(look, files)}${chatRules(look)}`;
}

/** Without the own font, for a page that has it already. */
export function chatRules(look: Look): string {
  const { textSize, header, css } = look;
  const isPlain = header === 'plain';
  const root = {
    'color-scheme': look.mode === 'page' ? 'light dark' : look.mode,
    'font-size': `${(textSize / USUAL_SIZE) * PERCENT}%`,
    ...variablesOf(look),
    '--header': isPlain ? 'var(--paper)' : 'var(--accent)',
    '--on-header': isPlain ? 'var(--ink)' : 'var(--on)',
    '--soft-header': isPlain ? 'var(--soft)' : 'var(--on)',
  };
  return `@layer look{${ruleOf(':root', root)}}\n${css}`;
}

/** For the button on the website and the window that it opens. */
export function buttonCss(look: Look): string {
  const { window, textSize, css } = look;
  const both = {
    ...variablesOf(look),
    '--width': `${window.width}px`,
    '--height': `${window.height}px`,
    '--text': `${textSize}px`,
  };
  return `@layer look{${ruleOf('.button,.window', both)}}\n${css}`;
}

function variablesOf(look: Look): Record<string, string> {
  const { colors, dark, font, ownFont, corners } = look;
  const inDark = new Map(Object.entries(paletteOf(dark ?? darkOf(colors))));
  const both = Object.entries(paletteOf(colors)).map(
    ([name, light]) => [`--${name}`, `light-dark(${light},${inDark.get(name)})`] as const,
  );
  return {
    ...Object.fromEntries<string>(both),
    '--round': `${corners}px`,
    '--font': `${ownFont ? `"${ownFont.name}",` : ''}${STACKS[font]}`,
  };
}

function ruleOf(selector: string, values: Record<string, string>): string {
  const lines = Object.entries(values).map(([name, value]) => `${name}:${value}`);
  return `${selector}{${lines.join(';')}}`;
}

/** The own font. Empty when there is none. */
export function fontCss({ ownFont }: Look, files: string): string {
  if (!ownFont) {
    return '';
  }
  const { name, regular, bold, isVariable } = ownFont;
  const face = (file: string, weight: string): string =>
    ruleOf('@font-face', {
      'font-family': `"${name}"`,
      src: `url("${files}${file}") format("woff2")`,
      'font-weight': weight,
      'font-display': 'swap',
    });
  // A file with one weight says so. Then the browser makes the bold words by itself.
  const first = face(regular, isVariable ? '1 1000' : '400');
  return bold === null ? first : `${first}${face(bold, '600 1000')}`;
}

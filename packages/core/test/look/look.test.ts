import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK } from '../../src/look/choices.ts';
import { buttonCss, chatCss } from '../../src/look/css.ts';
import { filesOf, Look } from '../../src/look/look.ts';
import { must } from '../../src/shared/must.ts';
import { parse } from '../../src/shared/valid.ts';
import { forReleaseBefore, StoredSettings } from '../../src/site/settings.ts';
import { sampleSettings } from '../../testing/index.ts';

const FILE = 'a'.repeat(64);
const BOLD = 'b'.repeat(64);

describe('a look', () => {
  it('needs nothing, because everything has its default', () => {
    expect(parse(Look, {})).toStrictEqual(DEFAULT_LOOK);
    expect(parse(Look, { colors: { accent: '#FF0000' }, window: { width: 500 } })).toStrictEqual({
      ...DEFAULT_LOOK,
      colors: { ...DEFAULT_LOOK.colors, accent: '#ff0000' },
      window: { width: 500, height: 700 },
    });
  });

  it.each([
    ['colors.accent', { colors: { accent: 'red;}' } }],
    ['colors.ink', { colors: { paper: '#ffffff', ink: '#999999' } }],
    ['dark.ink', { dark: { accent: '#ffffff', paper: '#000000', ink: '#222222' } }],
    ['ownFont.name', { ownFont: { name: 'a";}', regular: FILE, isVariable: false } }],
    ['ownFont.regular', { ownFont: { name: 'Lin', regular: '../a', isVariable: false } }],
    ['logo', { logo: 'https://example.test/logo.png' }],
    ['textSize', { textSize: 8 }],
    ['corners', { corners: 1.5 }],
    ['window.width', { window: { width: 2000 } }],
    ['offset.x', { offset: { x: -1 } }],
    ['button.shape', { button: { shape: 'star' } }],
    ['css', { css: 'a'.repeat(10_001) }],
    ['', { colour: '#ffffff' }],
  ])('is refused with a wrong "%s": %o', (path, wrong) => {
    expect(() => parse(Look, wrong)).toThrow(`not valid: ${path}`);
  });

  it('knows the files that it uses, each once', () => {
    const look = parse(Look, {
      logo: FILE,
      logoDark: FILE,
      button: { picture: FILE },
      ownFont: { name: 'Lin', regular: FILE, bold: BOLD, isVariable: false },
    });
    expect(filesOf(look)).toStrictEqual([FILE, BOLD]);
    expect(filesOf(parse(Look, {}))).toStrictEqual([]);
  });

  it('is made of the colour and the corner of a site from before there were looks', () => {
    const { look: _look, texts, ...others } = sampleSettings();
    const { greeting: _greeting, button: _button, field: _field, ...ro } = must(texts.ro);
    const old = { ...others, texts: { ro }, color: '#1B4332', side: 'left' };
    const read = StoredSettings.parse(old);
    expect(read).toStrictEqual({
      ...sampleSettings(),
      // Written out, because it stays also when a new site looks different.
      look: {
        ...DEFAULT_LOOK,
        colors: { accent: '#1b4332', paper: '#ffffff', ink: '#131b27' },
        font: 'system',
        corners: 16,
        header: 'plain',
        questions: 'headings',
        window: { width: 408, height: 680 },
        side: 'left',
      },
    });
    expect(StoredSettings.parse(read)).toStrictEqual(read);
  });

  it('has what is nearest to it in the release before', () => {
    const texts = { ro: { ...must(sampleSettings().texts.ro), greeting: 'Salut!' } };
    const { ro } = texts;
    const { greeting: _greeting, ...known } = ro;
    expect(forReleaseBefore(sampleSettings({ texts }))).toStrictEqual({
      ...sampleSettings({ texts }),
      texts: { ro: known },
      look: { ...sampleSettings().look, font: 'system', header: 'accent', questions: 'bubbles' },
    });
    const look = parse(Look, { font: 'mono', header: 'plain', questions: 'headings' });
    expect(forReleaseBefore(sampleSettings({ look }))).toMatchObject({ look });
  });
});

describe('the style sheets of a look', () => {
  const look = parse(Look, {
    textSize: 18,
    header: 'accent',
    ownFont: { name: 'Lin Sans', regular: FILE, isVariable: true },
    css: '.header{letter-spacing:1px}',
  });

  it('for the chat has its sizes, its font and, last, the rules of its owner', () => {
    const css = chatCss(look, '/files/');
    expect(css).toContain('font-size:112.5%');
    expect(css).toContain(`src:url("/files/${FILE}") format("woff2");font-weight:1 1000`);
    expect(css).toContain('--font:"Lin Sans","Figtree",system-ui');
    expect(css).toContain('--header:var(--accent)');
    expect(css).toContain(`--accent:light-dark(${DEFAULT_LOOK.colors.accent},`);
    expect(css.endsWith(`}}\n${look.css}`)).toBe(true);
  });

  it('for the button leaves the font to the website', () => {
    const css = buttonCss(look);
    expect(css).not.toContain('url(');
    expect(css).toContain('--font:"Lin Sans","Figtree",system-ui');
    expect(css).toContain('--width:400px');
    expect(css.endsWith(look.css)).toBe(true);
  });

  it('say which file is for the bold words', () => {
    const ownFont = { name: 'Lin', regular: FILE, bold: BOLD, isVariable: false };
    const css = chatCss(parse(Look, { ownFont }), '/files/');
    expect(css).toContain(`${FILE}") format("woff2");font-weight:400;`);
    expect(css).toContain(`${BOLD}") format("woff2");font-weight:600 1000;`);
  });

  function withTop(header: Look['header']): string {
    return chatCss(parse(Look, { header }), '');
  }

  it('put lights on the top only where somebody wants them', () => {
    expect(chatCss(parse(Look, {}), '')).toContain('--light:var(--bright);--shadow:var(--deep)');
    expect(withTop('accent')).toContain('--header:var(--accent)');
    expect(withTop('accent')).toContain('--light:transparent;--shadow:transparent');
    expect(withTop('plain')).toContain('--header:var(--paper);--on-header:var(--ink)');
  });

  it('stay dark or light when the look says so', () => {
    expect(chatCss(parse(Look, { mode: 'dark' }), '')).toContain('color-scheme:dark;');
    expect(chatCss(parse(Look, {}), '')).toContain('color-scheme:light dark;');
  });
});

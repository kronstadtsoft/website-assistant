import { describe, expect, it } from 'vitest';
import { Look } from '../../src/look/look.ts';
import { startFrom } from '../../src/look/ready-made.ts';
import { parse } from '../../src/shared/valid.ts';

const NAMES = ['standard', 'soft', 'sharp', 'classic', 'night'] as const;
const FILE = 'a'.repeat(64);
const OWN = parse(Look, {
  colors: { accent: '#aa2200', paper: '#fff8e7' },
  dark: { accent: '#ff8866', paper: '#000000', ink: '#ffffff' },
  mode: 'dark',
  logo: FILE,
  ownFont: { name: 'Lin', regular: FILE, isVariable: true },
  button: { shape: 'none', icon: 'spark', picture: FILE },
  side: 'left',
  offset: { x: 80, y: 90 },
  css: '.title { color: red }',
});

describe('a ready-made look', () => {
  it.each(NAMES)('%s can be saved, and keeps what belongs to the site', (name) => {
    const { logo, ownFont, side, offset, css } = OWN;
    const look = startFrom(name, OWN);
    expect(parse(Look, look)).toStrictEqual(look);
    expect(look).toMatchObject({ logo, ownFont, side, offset, css, dark: null });
    expect(look.colors.accent).toBe('#aa2200');
    expect(look.button).toMatchObject({ icon: 'spark', picture: FILE });
  });

  it('takes back everything else', () => {
    const round: Look = { ...OWN, button: { ...OWN.button, shape: 'round' } };
    const first = startFrom('standard', round);
    expect(startFrom('standard', startFrom('night', round))).toStrictEqual(first);
    expect(first).toMatchObject({ mode: 'page', button: { shape: 'words' } });
  });

  it('brings no button of ours to a website that has its own', () => {
    expect(startFrom('soft', OWN).button.shape).toBe('none');
  });
});

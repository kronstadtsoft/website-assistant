// Looks to start from. They use only what everybody can set, so each of them can be changed further.
import { DEFAULT_LOOK } from './choices.ts';
import type { Look } from './look.ts';

export const READY_MADE = {
  standard: {},
  soft: {
    font: 'friendly',
    corners: 28,
    header: 'accent',
    questions: 'bubbles',
    button: { ...DEFAULT_LOOK.button, shape: 'round' },
  },
  sharp: {
    font: 'system',
    corners: 0,
    header: 'plain',
    questions: 'headings',
    colors: { ...DEFAULT_LOOK.colors, ink: '#000000' },
  },
  classic: { font: 'serif', textSize: 17, corners: 6, header: 'accent', questions: 'headings' },
  night: { mode: 'dark', corners: 16, questions: 'bubbles' },
} as const satisfies Record<string, Partial<Look>>;

/** What says whose website it is stays: the accent, the pictures, the own font, the place and the own rules. */
export function startFrom(name: keyof typeof READY_MADE, own: Look): Look {
  const look: Look = { ...DEFAULT_LOOK, ...READY_MADE[name] };
  const { colors, button } = own;
  return {
    ...own,
    mode: look.mode,
    colors: { ...look.colors, accent: colors.accent },
    dark: null,
    font: look.font,
    textSize: look.textSize,
    corners: look.corners,
    header: look.header,
    questions: look.questions,
    window: look.window,
    button: {
      // Who has no button of ours has one of the website.
      shape: button.shape === 'none' ? 'none' : look.button.shape,
      icon: button.icon,
      picture: button.picture,
    },
  };
}

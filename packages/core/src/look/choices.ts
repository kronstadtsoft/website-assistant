// What can be chosen in a look, and what counts while nobody has chosen. No dependencies, so that the panel can use it.

/** `page`: dark on a dark page and light on a light one. */
export const MODES = ['page', 'light', 'dark'] as const;
export const FONTS = ['system', 'friendly', 'serif', 'mono'] as const;
export const HEADERS = ['plain', 'accent'] as const;
/** A question is the heading above its answer, or both are bubbles. */
export const QUESTIONS = ['headings', 'bubbles'] as const;
/** `none`: the website has its own button. */
export const SHAPES = ['words', 'round', 'none'] as const;
export const ICONS = ['chat', 'question', 'spark', 'headset'] as const;
export const SIDES = ['left', 'right'] as const;

interface Range {
  min: number;
  max: number;
}
/** In pixels. */
export const LOOK_SIZES = {
  text: { min: 14, max: 20 },
  corners: { min: 0, max: 28 },
  width: { min: 320, max: 640 },
  height: { min: 400, max: 900 },
  offset: { min: 0, max: 400 },
} satisfies Record<string, Range>;
export const MAX_LOOK = {
  /** Letters. */
  css: 10_000,
  fontName: 60,
  /** Bytes of one file. */
  picture: 100_000,
  font: 300_000,
  /** The longer side of a picture, in pixels. */
  side: 512,
};

export const DEFAULT_LOOK = {
  mode: 'page',
  colors: { accent: '#1f3b57', paper: '#ffffff', ink: '#131b27' },
  dark: null,
  font: 'system',
  ownFont: null,
  textSize: 16,
  corners: 16,
  header: 'plain',
  logo: null,
  logoDark: null,
  questions: 'headings',
  window: { width: 408, height: 680 },
  button: { shape: 'words', icon: 'chat', picture: null },
  side: 'right',
  offset: { x: 20, y: 20 },
  css: '',
} as const;

/** The classes that somebody's own CSS can rely on. They stay the same from one version to the next. */
export const CLASSES = {
  chat: [
    'chat',
    'header',
    'logo',
    'title',
    'tool',
    'menu',
    'log',
    'intro',
    'suggestions',
    'suggestion',
    'turn',
    'question',
    'answer',
    'waiting',
    'sources',
    'source',
    'rating',
    'contacts',
    'form',
    'field',
    'send',
  ],
  website: ['button', 'round', 'window'],
} as const;

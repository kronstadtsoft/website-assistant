// The one element that we add to the page. The button and the window hang in it.
import type { Settings, Theme } from './settings.ts';

/** The text of `loader.css`. `build.ts` puts it here. */
declare const LOADER_CSS: string;

/** The least that each needs on the screen, in pixels. On a small screen the window is the whole screen. */
const BUTTON = { width: 170, height: 60 };
const WINDOW_HEIGHT = 420;
const EDGE = 12;

export interface Host {
  root: ShadowRoot;
  /** The colours, the sizes and the place that somebody chose. */
  dress: (settings: Pick<Settings, 'look' | 'offset'>) => void;
  use: (theme: Theme) => void;
  /** A site that is zoomed with CSS would push the top of the window, with its close button, off the screen. */
  undoZoom: () => void;
  /** Hangs it on the page, again each time that the page drops it. `returning` runs right before. */
  stayOnPage: (returning: () => void) => void;
  leave: () => void;
}

export function createHost(settings: Settings): Host {
  const element = document.createElement('div');
  const root = element.attachShadow({ mode: 'open' });
  const styles = stylesOf(settings.look);
  root.adoptedStyleSheets = [styles];
  const watcher = new MutationObserver(() => {
    setTimeout(hang, 0);
  });
  let isLeaving = false;
  let returning: (() => void) | null = null;
  dress(settings);

  function dress({ look, offset }: Pick<Settings, 'look' | 'offset'>): void {
    styles.replaceSync(rulesOf(look));
    for (const [name, value] of Object.entries(placeOf(look, offset))) {
      setVariable(name, value);
    }
  }

  function setVariable(name: string, value: string): void {
    // A rule of the site for all elements must not change it.
    element.style.setProperty(`--sa-${name}`, value, 'important');
  }

  function hang(): void {
    if (element.isConnected || isLeaving) {
      return;
    }
    returning?.();
    undoZoom();
    document.documentElement.append(element);
    watcher.observe(document.documentElement, { childList: true });
  }

  function undoZoom(): void {
    const { zoom } = getComputedStyle(document.documentElement);
    setVariable('zoom', String(1 / (Number(zoom) || 1)));
  }

  return {
    root,
    dress,
    use: (theme) => setVariable('scheme', theme),
    undoZoom,
    // It hangs beside the body, not in it. Some sites replace the whole body to change pages, and an effect on the body
    // (a filter, a transform) would tie the button to the page instead of the window.
    stayOnPage(first) {
      returning = first;
      watcher.observe(document, { childList: true });
      hang();
    },
    leave() {
      isLeaving = true;
      watcher.disconnect();
      element.remove();
    },
  };
}

export function stylesOf(look: Settings['look']): CSSStyleSheet {
  const styles = new CSSStyleSheet();
  styles.replaceSync(rulesOf(look));
  return styles;
}

/** The rules of the owner are the last ones. */
function rulesOf(look: Settings['look']): string {
  return LOADER_CSS + look.css;
}

/** Where `loader.css` puts everything. However far from the corner, it stays on the screen. */
function placeOf(
  { side, width }: Settings['look'],
  offset: Settings['offset'],
): Record<string, string> {
  const beside = `max(${offset.x}px,env(safe-area-inset-${side}))`;
  const below = `${offset.y}px + env(safe-area-inset-bottom)`;
  const other = side === 'left' ? 'right' : 'left';
  return {
    [side]: `min(${beside},100vw - ${BUTTON.width}px)`,
    bottom: `min(${below},100dvh - ${BUTTON.height}px)`,
    [`window-${side}`]: `max(${EDGE}px,min(${beside},100vw - ${width + EDGE}px))`,
    'window-bottom': `min(${below},100dvh - ${WINDOW_HEIGHT}px)`,
    [other]: 'auto',
    [`window-${other}`]: 'auto',
  };
}

// The one element that we add to the page. The button and the window hang in it.
import { textColorOn } from '../color.ts';
import type { Settings } from './settings.ts';

/** The text of `loader.css`. `build.ts` puts it here. */
declare const LOADER_CSS: string;

/** The least that each needs on the screen, in pixels. On a small screen the window is the whole screen. */
const BUTTON = { width: 170, height: 60 };
const WINDOW = { width: 420, height: 420 };

export interface Host {
  root: ShadowRoot;
  /** A site that is zoomed with CSS would push the top of the window, with its close button, off the screen. */
  undoZoom: () => void;
  /** Hangs it on the page, again each time that the page drops it. `returning` runs right before. */
  stayOnPage: (returning: () => void) => void;
}

export function createHost(settings: Settings): Host {
  const element = document.createElement('div');
  const root = element.attachShadow({ mode: 'open' });
  const styles = new CSSStyleSheet();
  styles.replaceSync(LOADER_CSS);
  root.adoptedStyleSheets = [styles];
  for (const [name, value] of Object.entries(variablesOf(settings))) {
    setVariable(name, value);
  }

  function setVariable(name: string, value: string): void {
    // A rule of the site for all elements must not change it.
    element.style.setProperty(`--sa-${name}`, value, 'important');
  }

  function undoZoom(): void {
    const { zoom } = getComputedStyle(document.documentElement);
    setVariable('zoom', String(1 / (Number(zoom) || 1)));
  }

  return {
    root,
    undoZoom,
    // It hangs beside the body, not in it. Some sites replace the whole body to change pages, and an effect on the body
    // (a filter, a transform) would tie the button to the page instead of the window.
    stayOnPage(returning) {
      const watcher = new MutationObserver(() => {
        setTimeout(hang, 0);
      });
      function hang(): void {
        if (element.isConnected) {
          return;
        }
        returning();
        undoZoom();
        document.documentElement.append(element);
        watcher.observe(document.documentElement, { childList: true });
      }
      watcher.observe(document, { childList: true });
      hang();
    },
  };
}

/** What `loader.css` takes from the settings. However far from the corner, everything stays on the screen. */
function variablesOf({ color, side, offset }: Settings): Record<string, string> {
  const beside = `max(${offset.x}px,env(safe-area-inset-${side}))`;
  const below = `${offset.y}px + env(safe-area-inset-bottom)`;
  return {
    color,
    on: textColorOn(color),
    [side]: `min(${beside},100vw - ${BUTTON.width}px)`,
    bottom: `min(${below},100dvh - ${BUTTON.height}px)`,
    [`window-${side}`]: `min(${beside},100vw - ${WINDOW.width}px)`,
    'window-bottom': `min(${below},100dvh - ${WINDOW.height}px)`,
  };
}

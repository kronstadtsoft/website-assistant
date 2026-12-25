import { describe, expect, it } from 'vitest';
import { fitToText } from '../src/parts/use-fitted.ts';

/** Of a field that is as tall as its rows. */
const ROWS = 200;
/** What of a dialog is on the screen. */
const SEEN = 400;

interface Dialog {
  box: Parameters<typeof fitToText>[0];
  /** How far down somebody has scrolled. */
  top: number;
}

/**
 * A dialog that scrolls, with only a long field in it. Whenever something is measured, the browser moves the dialog up
 * if there is no longer enough to scroll.
 */
function dialogWith(
  text: { height: number },
  { height, top }: { height: number; top: number },
): Dialog {
  const style = { height: `${height}px`, marginBottom: '' };
  const dialog: Dialog = {
    top,
    box: {
      style,
      get offsetHeight() {
        return measured();
      },
      get scrollHeight() {
        return Math.max(text.height, measured() - 2);
      },
    },
  };
  function measured(): number {
    const tall = style.height === 'auto' ? ROWS : pixels(style.height);
    const below = pixels(style.marginBottom);
    dialog.top = Math.max(0, Math.min(dialog.top, tall + below - SEEN));
    return tall;
  }
  return dialog;
}

function pixels(length: string): number {
  return Number(length.replace('px', ''));
}

describe(fitToText, () => {
  it('makes a field as tall as its text, and does not move the dialog around it', () => {
    const dialog = dialogWith({ height: 1024 }, { height: 1002, top: 600 });
    fitToText(dialog.box);
    expect(dialog.top).toBe(600);
    expect(dialog.box.style).toStrictEqual({ height: '1026px', marginBottom: '' });
  });

  it('makes it smaller again when there is less text', () => {
    const { box } = dialogWith({ height: 500 }, { height: 1002, top: 0 });
    fitToText(box);
    expect(box.style).toStrictEqual({ height: '502px', marginBottom: '' });
  });
});

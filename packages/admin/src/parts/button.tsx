import type { ReactNode } from 'react';

export interface ButtonProps {
  children: string;
  kind?: 'main' | 'plain' | 'quiet' | 'danger' | undefined;
  /** It cannot be used now, for a reason that is on the screen. */
  disabled?: boolean;
  /** What it started is on its way. */
  isBusy?: boolean | undefined;
  /** In a list, every line has the same button. This tells a screen reader which line it belongs to. */
  about?: string | undefined;
  /** Without it, the button sends the form that it is in. */
  onPress?: () => void;
}

/** While it is off, it keeps the focus and pressing it does nothing. The browser would throw the focus away. */
export function Button({
  children,
  kind = 'plain',
  disabled = false,
  isBusy = false,
  about,
  onPress,
}: ButtonProps): ReactNode {
  const isOff = disabled || isBusy;
  return (
    <button
      type={onPress ? 'button' : 'submit'}
      className={`button ${kind}`}
      aria-disabled={isOff}
      aria-label={about === undefined ? undefined : `${children}: ${about}`}
      onClick={(event) => {
        if (isOff) {
          event.preventDefault();
        } else {
          onPress?.();
        }
      }}
    >
      {children}
    </button>
  );
}

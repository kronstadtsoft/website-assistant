import { type ReactNode, useContext, useEffect, useId, useRef } from 'react';
import { words } from '../messages/messages.ts';
import { AwayContext } from './away.ts';
import { CloseIcon } from './close-icon.tsx';
import { Message } from './message.tsx';
import { SaidContext } from './talk.ts';
import { useFocusBack } from './use-focus-back.ts';

/** A step on top of the page. It is open for as long as it is on the page. */
export function Dialog({
  title,
  isQuestion = false,
  isBusy = false,
  onClose,
  children,
}: {
  title: string;
  /** The title is the whole text, and the answers are the only way out. */
  isQuestion?: boolean;
  /** What it sent is on its way. It stays open until the answer is here, which may close it or be shown in it. */
  isBusy?: boolean;
  /** Without it, the dialog cannot be closed. */
  onClose?: () => void;
  children: ReactNode;
}): ReactNode {
  const box = useRef<HTMLDialogElement>(null);
  const close = isBusy ? undefined : onClose;
  const name = useId();
  const isAway = useContext(AwayContext);
  const closeMessage = useContext(SaidContext)?.onClose;
  // It is about the step before this one, and it would cover the buttons of a small screen.
  useEffect(() => closeMessage?.(), [closeMessage]);
  useEffect(() => {
    if (isAway) {
      return;
    }
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [isAway]);
  // The browser gives the focus back too, but not to a dialog that was closed and opened again in the meantime.
  useFocusBack();

  /** After a second Escape, the browser closes a dialog without asking. */
  function closedByBrowser(): void {
    if (isAway || box.current?.open !== false) {
      return;
    }
    if (close) {
      close();
    } else {
      box.current.showModal();
    }
  }

  return (
    <dialog
      ref={box}
      aria-labelledby={name}
      onClose={closedByBrowser}
      onCancel={(event) => {
        event.preventDefault();
        close?.();
      }}
    >
      {isQuestion ? (
        <p id={name}>{title}</p>
      ) : (
        <header className="top">
          <h2 id={name}>{title}</h2>
          {onClose && <CloseButton onPress={close} />}
        </header>
      )}
      {children}
      <Message />
    </dialog>
  );
}

/** It stays where it is while it can do nothing, so that it keeps the focus. */
function CloseButton({ onPress }: { onPress: (() => void) | undefined }): ReactNode {
  return (
    <button
      type="button"
      className="close"
      aria-label={words.general.close}
      aria-disabled={!onPress}
      onClick={onPress}
    >
      <CloseIcon />
    </button>
  );
}

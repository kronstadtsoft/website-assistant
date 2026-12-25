import { type ReactNode, useContext } from 'react';
import { words } from '../messages/messages.ts';
import { CloseIcon } from './close-icon.tsx';
import { SaidContext } from './talk.ts';

/**
 * The message after an action. The page has one, and so has every dialog, at the same place: while a dialog is open,
 * nobody can hear or press what is outside it.
 */
export function Message(): ReactNode {
  const message = useContext(SaidContext);
  if (!message) {
    return null;
  }
  const { said, onClose } = message;
  const text = said && <span key={said.at}>{said.text}</span>;
  const isBad = said?.tone === 'bad';
  return (
    <div className={said ? `said ${said.tone}` : 'said'}>
      <output>{!isBad && text}</output>
      <p role="alert">{isBad && text}</p>
      {said && (
        <button type="button" aria-label={words.general.closeMessage} onClick={onClose}>
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

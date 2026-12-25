import { invitationLink } from '@website-assistant/core/values';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { hour } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { CopyButton } from '../parts/copy-button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { LinkField } from '../parts/link-field.tsx';
import { useTalk } from '../parts/talk.ts';
import type { NewLink, OwnPasskey } from './own-data.ts';
import { QrCode } from './qr-code.tsx';

/** Opened on another device, it makes a passkey there for the same person. It closes when that has happened. */
export function DeviceLink({
  link: { token, until },
  passkeys,
  onClose,
}: {
  link: NewLink;
  /** All that this person has at this moment. */
  passkeys: OwnPasskey[];
  onClose: () => void;
}): ReactNode {
  const { say } = useTalk();
  const body = useId();
  // The other device has its own once there is one that was not here when the link was made.
  const before = useRef(new Set(passkeys.map(({ id }) => id)));
  useEffect(() => {
    if (passkeys.some(({ id }) => !before.current.has(id))) {
      say(words.account.deviceAdded);
      onClose();
    }
  }, [passkeys, say, onClose]);
  const link = invitationLink(location.origin, token);
  return (
    <Dialog title={words.account.scanTitle} onClose={onClose}>
      <p id={body}>{words.account.scanBody(hour(until))}</p>
      <QrCode text={link} label={words.account.qrCode} />
      <LinkField link={link} label={words.account.deviceLink} describedBy={body} />
      <div className="row end">
        <CopyButton text={link}>{words.account.copyLink}</CopyButton>
        <Button onPress={onClose}>{words.general.close}</Button>
      </div>
    </Dialog>
  );
}

import { type ReactNode, useState } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { Button } from '../parts/button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { useTalk } from '../parts/talk.ts';
import { useNow } from '../parts/use-now.ts';
import { useReload } from '../server/use-reload.ts';
import { DeviceLink } from './device-link.tsx';
import {
  linkDevice,
  type NewLink,
  OWN_PASSKEYS,
  type OwnPasskey,
  removePasskey,
  useOwnChange,
  useOwnPasskeys,
} from './own-data.ts';

/** With what this person can sign in, and a way to add another device. */
export function Passkeys(): ReactNode {
  const [link, setLink] = useState<NewLink | null>(null);
  const now = useNow();
  const own = useOwnPasskeys({ isWaiting: link !== null && now < link.until });
  return (
    <section className="part">
      <h2>{words.account.passkeys}</h2>
      <Loaded query={own}>
        {(passkeys) => (
          <>
            <ul className="rows">
              {passkeys.map((passkey) => (
                <OnePasskey key={passkey.id} passkey={passkey} isLast={passkeys.length === 1} />
              ))}
            </ul>
            {passkeys.length === 1 && <p className="notice">{words.account.onlyOne}</p>}
            <AddDevice onLink={setLink} />
            {link && (
              <DeviceLink
                key={link.token}
                link={link}
                passkeys={passkeys}
                onClose={() => setLink(null)}
              />
            )}
          </>
        )}
      </Loaded>
    </section>
  );
}

function AddDevice({ onLink }: { onLink: (link: NewLink) => void }): ReactNode {
  const add = useOwnChange({ change: linkDevice, onDone: onLink });
  return (
    <div>
      <Button isBusy={add.isPending} onPress={() => add.mutate()}>
        {words.account.addDevice}
      </Button>
    </div>
  );
}

function OnePasskey({
  passkey: { id, name, createdAt, isInUse },
  isLast,
}: {
  passkey: OwnPasskey;
  isLast: boolean;
}): ReactNode {
  const { say } = useTalk();
  const reload = useReload(OWN_PASSKEYS);
  const shown = name || words.account.unnamed;
  const added = words.account.added(day(createdAt));
  const remove = useOwnChange({
    change: async () => removePasskey(id),
    async onDone() {
      if (isInUse) {
        // Their session has ended with it. Nothing that was on the screen may stay in the memory of this page.
        location.assign('/');
        return;
      }
      say(words.account.passkeyRemoved);
      await reload();
    },
  });
  return (
    <li>
      <span>
        {shown} <span className="soft">{isInUse ? `${added}, ${words.account.inUse}` : added}</span>
      </span>
      {!isLast && (
        <AskButton
          kind="quiet"
          isBusy={remove.isPending}
          about={`${shown}, ${added}`}
          question={
            isInUse ? words.account.removeInUseAsk(shown) : words.account.removePasskeyAsk(shown)
          }
          onYes={() => remove.mutate()}
        >
          {words.account.removePasskey}
        </AskButton>
      )}
    </li>
  );
}

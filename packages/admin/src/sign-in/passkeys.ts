// Passkeys, as the browser and the server do them together.
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnError,
} from '@simplewebauthn/browser';
import { parseResponse } from 'hono/client';
import { words } from '../messages/messages.ts';
import { passkeys } from '../server/server.ts';

export const hasPasskeys = browserSupportsWebAuthn();

export async function signInWithPasskey(): Promise<void> {
  const optionsJSON = await parseResponse(passkeys.passkey.options.$post());
  const answer = await startAuthentication({ optionsJSON });
  await parseResponse(passkeys.passkey.$post({ json: { answer } }));
}

/** Whom a link is for. It can still be used after this. */
export async function nameOnLink(token: string): Promise<string> {
  const { name } = await parseResponse(passkeys.link.$post({ json: { token } }));
  return name;
}

/** Uses the link: makes a passkey on this device, and signs in with it. */
export async function joinWithPasskey(token: string): Promise<void> {
  // Asked for again, because what the browser needs is good for a few minutes only.
  const { options } = await parseResponse(passkeys.link.$post({ json: { token } }));
  const answer = await startRegistration({ optionsJSON: options });
  await parseResponse(passkeys.join.$post({ json: { token, answer } }));
}

/** Why the browser gave no passkey. For everything else, that it could not be done. */
export function passkeyFailure(error: unknown): string {
  if (isDismissed(error)) {
    return words.signIn.noPasskey;
  }
  return isAlreadyThere(error) ? words.welcome.alreadyThere : words.general.notDone;
}

/** Closed the window of the browser, waited too long, or has no passkey for this address. */
function isDismissed(error: unknown): boolean {
  return error instanceof Error && ['NotAllowedError', 'AbortError'].includes(error.name);
}

function isAlreadyThere(error: unknown): boolean {
  return (
    error instanceof WebAuthnError && error.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED'
  );
}

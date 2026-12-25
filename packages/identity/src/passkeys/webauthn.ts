// The only file that knows the library for passkeys. It stores nothing.

import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { decodeClientDataJSON, isoBase64URL } from '@simplewebauthn/server/helpers';
import { type Linked, MINUTE, type Passkey } from '@website-assistant/core';
import { z } from 'zod';

const MINUTES_TO_ANSWER = 5;
/** How long somebody has for the window of their browser. */
export const TIME_TO_ANSWER = MINUTES_TO_ANSWER * MINUTE;
/** The browser shows it next to the address of the panel. */
const PRODUCT = 'Website Assistant';

/** The ways in which a browser reaches a device. */
const TRANSPORTS = ['ble', 'cable', 'hybrid', 'internal', 'nfc', 'smart-card', 'usb'] as const;

type NewPasskey = Pick<Passkey, 'id' | 'publicKey' | 'signCount' | 'transports'>;
/** For signing in. Some extensions have bytes in them, which JSON has not, and we ask for none of those. */
export type ToEnter = Omit<PublicKeyCredentialRequestOptionsJSON, 'extensions'>;
/** For making a passkey. */
export type ToMake = Omit<PublicKeyCredentialCreationOptionsJSON, 'extensions'>;

/**
 * What the browser asks of a device, and what we make of the answer. The device must always check its owner,
 * by a fingerprint, a face or a PIN: so a passkey is two steps in one, and a found phone opens nothing.
 */
export interface Webauthn {
  /** For signing in, with any passkey that the browser has for this address. */
  toEnter: () => Promise<ToEnter>;
  /** How often the passkey was used by now. Null when the answer is not from this passkey, or not to this challenge. */
  countIn: (
    answer: AuthenticationResponseJSON,
    asked: { challenge: string; passkey: Passkey; person: string },
  ) => Promise<number | null>;
  /** For making a passkey, on a device that has none of `known`. */
  toMake: (person: Linked, known: Passkey[]) => Promise<ToMake>;
  /** Null when the answer is not right. */
  madeIn: (answer: RegistrationResponseJSON, challenge: string) => Promise<NewPasskey | null>;
}

export function createWebauthn(origin: string): Webauthn {
  const { hostname } = new URL(origin);
  const expected = {
    expectedOrigin: origin,
    expectedRPID: hostname,
    requireUserVerification: true,
  };

  return {
    toEnter: async () =>
      generateAuthenticationOptions({
        rpID: hostname,
        userVerification: 'required',
        timeout: TIME_TO_ANSWER,
      }),

    async countIn(answer, { challenge, passkey, person }) {
      const { userHandle } = answer.response;
      if (userHandle !== undefined && userHandle !== handleOf(person)) {
        return null;
      }
      const credential = {
        id: passkey.id,
        publicKey: isoBase64URL.toBuffer(passkey.publicKey),
        counter: passkey.signCount,
      };
      const checked = await orNull(
        verifyAuthenticationResponse({
          ...expected,
          response: answer,
          expectedChallenge: challenge,
          credential,
        }),
      );
      return checked?.verified === true ? checked.authenticationInfo.newCounter : null;
    },

    toMake: async ({ id, name, email }, known) =>
      generateRegistrationOptions({
        rpName: PRODUCT,
        rpID: hostname,
        userID: isoBase64URL.toBuffer(handleOf(id)),
        userName: email,
        userDisplayName: name,
        timeout: TIME_TO_ANSWER,
        attestationType: 'none',
        excludeCredentials: known.map((passkey) => ({
          id: passkey.id,
          transports: TRANSPORTS.filter((one) => passkey.transports.includes(one)),
        })),
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      }),

    async madeIn(answer, challenge) {
      const checked = await orNull(
        verifyRegistrationResponse({ ...expected, response: answer, expectedChallenge: challenge }),
      );
      if (checked?.verified !== true) {
        return null;
      }
      const { id, publicKey, counter } = checked.registrationInfo.credential;
      return {
        id,
        publicKey: isoBase64URL.fromBuffer(publicKey),
        signCount: counter,
        transports: answer.response.transports ?? [],
      };
    },
  };
}

/** The passkey carries it, and gives it back when it is used. */
function handleOf(person: string): string {
  return isoBase64URL.fromUTF8String(person);
}

/** The library throws for every kind of wrong answer. All of them mean the same here: nobody gets in. */
async function orNull<T>(checking: Promise<T>): Promise<T | null> {
  try {
    return await checking;
  } catch {
    return null;
  }
}

const MAX_PIECE = 20_000;
const Piece = z.base64url().min(1).max(MAX_PIECE);
/** The device signs it together with our challenge. */
const ClientData = Piece.refine((text) => challengeIn(text) !== null, 'cannot be read');
const Common = {
  id: Piece,
  rawId: Piece,
  type: z.literal('public-key'),
  clientExtensionResults: z.object({}),
};

/** What a browser sends after somebody used a passkey. Only `countIn` says whether it is right. */
export const UsedPasskey: z.ZodType<AuthenticationResponseJSON> = z.object({
  ...Common,
  response: z.object({
    clientDataJSON: ClientData,
    authenticatorData: Piece,
    signature: Piece,
    userHandle: Piece.exactOptional(),
  }),
});

/** What a browser sends after it made a passkey. Only `madeIn` says whether it is right. */
export const MadePasskey: z.ZodType<RegistrationResponseJSON> = z.object({
  ...Common,
  response: z.object({
    clientDataJSON: ClientData,
    attestationObject: Piece,
    transports: z.array(z.enum(TRANSPORTS)).max(TRANSPORTS.length).exactOptional(),
  }),
});

/** Which challenge this is the answer to, as the device says. Null when it cannot be read. */
export function challengeIn(clientDataJSON: string): string | null {
  try {
    return z.object({ challenge: Piece }).parse(decodeClientDataJSON(clientDataJSON)).challenge;
  } catch {
    return null;
  }
}

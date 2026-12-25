// A device that makes and uses passkeys, in software. The signatures are real, so the server checks them as it always does.
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import { isoBase64URL, isoCBOR } from '@simplewebauthn/server/helpers';
import type { ToEnter, ToMake } from '../src/passkeys/webauthn.ts';

type Bytes = Uint8Array<ArrayBuffer>;

const EC = { name: 'ECDSA', namedCurve: 'P-256' };
const PRESENT = 0x01;
/** The device checked that it is its owner. */
const VERIFIED = 0x04;
const HAS_KEY = 0x40;
const COORDINATE = 32;
const ID_LENGTH = 16;
const INTEGER_TAG = 0x02;
const SEQUENCE_TAG = 0x30;
const LARGEST_POSITIVE = 127;

export interface PasskeyDevice {
  make: (options: ToMake) => Promise<RegistrationResponseJSON>;
  /** `at` is the address that asks, and `count` what the device says about how often it was used. */
  use: (options: ToEnter, at?: string, count?: number) => Promise<AuthenticationResponseJSON>;
}

export function passkeyDevice(
  origin: string,
  { checksOwner = true }: { checksOwner?: boolean } = {},
): PasskeyDevice {
  const id = isoBase64URL.fromBuffer(crypto.getRandomValues(new Uint8Array(ID_LENGTH)));
  const keys = crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
  const owner = checksOwner ? VERIFIED : 0;
  let uses = 0;
  let owned: string | undefined;

  function clientData(type: string, challenge: string, at = origin): Bytes {
    return bytesOf(JSON.stringify({ type, challenge, origin: at, crossOrigin: false }));
  }

  async function authenticatorData(site: string, flags: number, extra: Bytes): Promise<Bytes> {
    const counter = new Uint8Array(4);
    new DataView(counter.buffer).setUint32(0, uses);
    return joined(await sha256(bytesOf(site)), Uint8Array.of(flags), counter, extra);
  }

  async function publicKey(): Promise<Bytes> {
    const { publicKey: key } = await keys;
    const point = new Uint8Array(await crypto.subtle.exportKey('raw', key));
    // The names of a COSE key: its type, its algorithm, its curve, and the two coordinates.
    const parts: [number, number | Bytes][] = [
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, point.slice(1, 1 + COORDINATE)],
      [-3, point.slice(1 + COORDINATE)],
    ];
    return isoCBOR.encode(new Map(parts));
  }

  return {
    async make({ challenge, rp, user }) {
      owned = user.id;
      const rawId = isoBase64URL.toBuffer(id);
      const length = Uint8Array.of(0, rawId.length);
      const model = new Uint8Array(ID_LENGTH);
      const credential = joined(model, length, rawId, await publicKey());
      const flags = PRESENT + owner + HAS_KEY;
      const authData = await authenticatorData(rp.id ?? '', flags, credential);
      const attestation = new Map<string, unknown>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', authData],
      ]);
      return {
        id,
        rawId: id,
        type: 'public-key',
        clientExtensionResults: {},
        response: {
          clientDataJSON: isoBase64URL.fromBuffer(clientData('webauthn.create', challenge)),
          attestationObject: isoBase64URL.fromBuffer(
            isoCBOR.encode(attestation as Parameters<typeof isoCBOR.encode>[0]),
          ),
          transports: ['internal'],
        },
      };
    },

    async use({ challenge, rpId = '' }, at = origin, count = uses + 1) {
      uses = count;
      const client = clientData('webauthn.get', challenge, at);
      const authData = await authenticatorData(rpId, PRESENT + owner, new Uint8Array());
      const { privateKey } = await keys;
      const signature = await crypto.subtle.sign(
        { name: 'ECDSA', hash: 'SHA-256' },
        privateKey,
        joined(authData, await sha256(client)),
      );
      return {
        id,
        rawId: id,
        type: 'public-key',
        clientExtensionResults: {},
        response: {
          clientDataJSON: isoBase64URL.fromBuffer(client),
          authenticatorData: isoBase64URL.fromBuffer(authData),
          signature: isoBase64URL.fromBuffer(inDer(new Uint8Array(signature))),
          ...(owned !== undefined && { userHandle: owned }),
        },
      };
    },
  };
}

function bytesOf(text: string): Bytes {
  return new TextEncoder().encode(text);
}

async function sha256(data: Bytes): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

function joined(...pieces: Bytes[]): Bytes {
  return Uint8Array.from(pieces.flatMap((piece) => [...piece]));
}

/** Devices send a signature as two whole numbers in DER. The Web Crypto API gives them one after the other. */
function inDer(signature: Bytes): Bytes {
  const numbers = [signature.slice(0, COORDINATE), signature.slice(COORDINATE)].map((half) => {
    const start = half.findIndex((byte) => byte !== 0);
    const digits = half.slice(start);
    const positive =
      (digits[0] ?? 0) > LARGEST_POSITIVE ? joined(Uint8Array.of(0), digits) : digits;
    return joined(Uint8Array.of(INTEGER_TAG, positive.length), positive);
  });
  const both = joined(...numbers);
  return joined(Uint8Array.of(SEQUENCE_TAG, both.length), both);
}

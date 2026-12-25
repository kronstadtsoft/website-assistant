// A browser of a staff member: it keeps its cookies, and talks to the panel in the way that the real page does.
import type { StaffApi } from '@website-assistant/api';
import { must } from '@website-assistant/core/must';
import { hc } from 'hono/client';
import type { AccessApi, OwnApi, PasskeyApi } from '../src/index.ts';
import type { PasskeyDevice } from './passkey-device.ts';

export type Ask = (request: Request) => Response | Promise<Response>;

export interface Browser {
  auth: ReturnType<typeof hc<PasskeyApi>>;
  own: ReturnType<typeof hc<OwnApi>>;
  company: ReturnType<typeof hc<AccessApi>>;
  panel: ReturnType<typeof hc<StaffApi>>;
  cookies: Map<string, string>;
  /** The lines that the server sent, with their attributes. */
  setCookies: string[];
  /** The next requests carry these too. */
  headers: Map<string, string>;
}

export function openBrowser(ask: Ask, origin: string): Browser {
  const cookies = new Map<string, string>();
  const headers = new Map([['origin', origin]]);
  const setCookies: string[] = [];

  function keep(line: string): void {
    setCookies.push(line);
    const [pair = ''] = line.split(';');
    const [name = '', ...value] = pair.split('=');
    if (/max-age=0(?:;|$)/iu.test(line)) {
      cookies.delete(name);
    } else {
      cookies.set(name, value.join('='));
    }
  }

  async function send(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const request = new Request(input, init);
    request.headers.set('cookie', [...cookies].map((pair) => pair.join('=')).join('; '));
    for (const [name, value] of headers) {
      request.headers.set(name, value);
    }
    const response = await ask(request);
    for (const line of response.headers.getSetCookie()) {
      keep(line);
    }
    return response;
  }

  return {
    auth: hc<PasskeyApi>(`${origin}/api/auth`, { fetch: send }),
    own: hc<OwnApi>(`${origin}/api/auth/own`, { fetch: send }),
    company: hc<AccessApi>(`${origin}/api/auth`, { fetch: send }),
    panel: hc<StaffApi>(`${origin}/api`, { fetch: send }),
    cookies,
    setCookies,
    headers,
  };
}

export function tokenIn(link: string): string {
  return new URL(link).hash.slice(1);
}

/** Opens a link and makes a passkey with it. Returns the status of the last answer. */
export async function join(
  { auth }: Browser,
  token: string,
  device: PasskeyDevice,
): Promise<number> {
  const opened = await auth.link.$post({ json: { token } });
  if (!opened.ok) {
    return opened.status;
  }
  const { options } = await opened.json();
  const joined = await auth.join.$post({ json: { token, answer: await device.make(options) } });
  return joined.status;
}

/** Signs in with a passkey of this device. Returns the status of the last answer. */
export async function enter({ auth }: Browser, device: PasskeyDevice): Promise<number> {
  const options = await auth.passkey.options.$post();
  const answer = await device.use(must(await options.json()));
  const entered = await auth.passkey.$post({ json: { answer } });
  return entered.status;
}

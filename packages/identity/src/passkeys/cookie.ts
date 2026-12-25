// Where the browser keeps its session.
import { SECOND } from '@website-assistant/core';
import type { Context } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { type CookieOptions, parse } from 'hono/utils/cookie';
import { SESSION } from './sign-in.ts';

const NAME = 'session';
/** Only this address gets it, only over a safe connection, and no script and no other page can use it. */
const SAFE: CookieOptions = {
  prefix: 'host',
  path: '/',
  secure: true,
  httpOnly: true,
  sameSite: 'Strict',
};

export function tokenIn(request: Request): string | null {
  const stored = `__Host-${NAME}`;
  return parse(request.headers.get('cookie') ?? '', stored)[stored] ?? null;
}

export function keepToken(context: Context, token: string): void {
  setCookie(context, NAME, token, { ...SAFE, maxAge: SESSION / SECOND });
}

export function forgetToken(context: Context): void {
  deleteCookie(context, NAME, SAFE);
}

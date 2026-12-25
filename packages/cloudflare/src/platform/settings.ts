// What is set for each Worker in Cloudflare. An empty setting counts as missing.
import { isKey, originOf } from '@website-assistant/core';

/** One installation serves one workspace. Every record names it, so that this can change later. */
export const WORKSPACE = 'main';

/** Both Workers need these, with the same values. */
export interface AiSettings {
  /** Encrypts the keys of the AI providers. */
  SECRETS_KEY?: string;
  /** Adds a model without intelligence, for development and tests. What each call costs, in billionths of a dollar. */
  DEMO_MODEL?: string;
}

/** How alerts reach people. Without any of them, only the panel shows alerts. */
export interface AlertSettings {
  /** The sender of the e-mails. Its domain must be set up in Cloudflare's Email Service. */
  ALERTS_FROM?: string;
  /** Where to post them, such as the address of an incoming webhook of Slack. */
  ALERTS_WEBHOOK?: string;
}

export interface PanelSettings extends AiSettings, AlertSettings {
  /** Where the panel is, such as https://panel.example.com. */
  ORIGIN?: string;
  /** Where visitors get the chat, such as https://chat.example.com. The panel puts it into the code for a site. */
  CHAT_ORIGIN?: string;
  BACKUP_KEY?: string;
  /** Such as https://company.cloudflareaccess.com. With it, Cloudflare Access signs staff in, and not we. */
  ACCESS_TEAM?: string;
  /** The "Application Audience" tag of the panel in Cloudflare Access. */
  ACCESS_AUDIENCE?: string;
}

export function isSet(value: string | undefined): value is string {
  return value !== undefined && value !== '';
}

/** Without it nothing works, so that nobody finds out only later. */
export function needed<Name extends string>(
  name: Name,
  settings: Partial<Record<Name, string>>,
): string {
  const value = settings[name];
  if (!isSet(value)) {
    throw namedError(`missing setting ${name}`);
  }
  return value;
}

/** A key that is wrong would be noticed only when somebody needs what it has sealed. */
export function neededKey<Name extends string>(
  name: Name,
  settings: Partial<Record<Name, string>>,
): string {
  const key = needed(name, settings);
  if (!isKey(key)) {
    throw namedError(`wrong setting ${name}`);
  }
  return key;
}

/** As browsers send it, also when somebody has set it with a slash at the end. */
export function neededOrigin<Name extends string>(
  name: Name,
  settings: Partial<Record<Name, string>>,
): string {
  const origin = originOf(needed(name, settings));
  if (origin === null) {
    throw namedError(`wrong setting ${name}`);
  }
  return origin;
}

/** All that a trace keeps of an error is its name, so this one says what is wrong. */
export function namedError(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

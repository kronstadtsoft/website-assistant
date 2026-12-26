// The settings of a site as somebody types them, and back.
import type { SiteSettings } from '@website-assistant/core';
import { isSafeLink, LOCALES, type Locale, localesOf } from '@website-assistant/core/values';
import { linesOf, originIn, withScheme } from '../parts/typed.ts';

export interface TextsForm {
  scope: string;
  /** One on each line. */
  suggestions: string;
  fallback: string;
  /** Empty: our own words. */
  greeting: string;
  button: string;
  field: string;
}
export interface ContactForm {
  /** Tells the lines on the screen apart. */
  id: number;
  label: string;
  /** A phone number, an e-mail address or a page. */
  where: string;
}

export interface SettingsForm {
  name: string;
  locale: Locale;
  /** The languages that the assistant speaks. */
  texts: Partial<Record<Locale, TextsForm>>;
  /** One on each line. */
  origins: string;
  look: SiteSettings['look'];
  contacts: ContactForm[];
  privacyUrl: string;
  writer: string;
  judge: string;
  month: string;
  day: string;
  warnAt: string;
  retentionDays: string;
}

export const NO_TEXTS: TextsForm = {
  scope: '',
  suggestions: '',
  fallback: '',
  greeting: '',
  button: '',
  field: '',
};

export function formOf(settings: SiteSettings): SettingsForm {
  const { name, locale, origins, look, contacts, privacyUrl, models, caps } = settings;
  return {
    name,
    locale,
    texts: perLocale(settings.texts, ({ suggestions, greeting, button, field, ...own }) => ({
      ...own,
      suggestions: suggestions.join('\n'),
      greeting: greeting ?? '',
      button: button ?? '',
      field: field ?? '',
    })),
    origins: origins.join('\n'),
    look,
    contacts: contacts.map(({ label, href }, id) => ({ id, label, where: whereOf(href) })),
    privacyUrl: privacyUrl ?? '',
    writer: models.writer,
    judge: models.judge,
    month: String(caps.month),
    day: String(caps.day),
    warnAt: String(caps.warnAt),
    retentionDays: String(settings.retentionDays),
  };
}

export function settingsFrom(form: SettingsForm): SiteSettings {
  const { name, locale, look } = form;
  return {
    format: 1,
    name,
    locale,
    texts: perLocale(form.texts, ({ suggestions, greeting, button, field, ...own }) => ({
      ...own,
      suggestions: linesOf(suggestions),
      greeting: orNull(greeting),
      button: orNull(button),
      field: orNull(field),
    })),
    origins: [...new Set(linesOf(form.origins).map((line) => originIn(line) ?? line))],
    look,
    contacts: form.contacts.map(({ label, where }) => ({ label, href: hrefOf(where) })),
    privacyUrl: orNull(form.privacyUrl) === null ? null : withScheme(form.privacyUrl.trim()),
    retentionDays: Number(form.retentionDays),
    models: { writer: form.writer, judge: form.judge },
    caps: { month: Number(form.month), day: Number(form.day), warnAt: Number(form.warnAt) },
  };
}

function orNull(typed: string): string | null {
  return typed.trim() === '' ? null : typed.trim();
}

function perLocale<From, To>(
  texts: Partial<Record<Locale, From>>,
  change: (texts: From) => To,
): Partial<Record<Locale, To>> {
  const changed: Partial<Record<Locale, To>> = {};
  for (const locale of localesOf({ texts })) {
    const from = texts[locale];
    if (from !== undefined) {
      changed[locale] = change(from);
    }
  }
  return changed;
}

/** With texts for this language, or without. The languages stay in the same order, so that the same is the same. */
export function withLanguage(
  texts: SettingsForm['texts'],
  locale: Locale,
  own?: TextsForm,
): SettingsForm['texts'] {
  const all = { ...texts, [locale]: own };
  return Object.fromEntries(
    LOCALES.filter((one) => all[one] !== undefined).map((one) => [one, all[one]]),
  );
}

const PHONE = /^\+?[\d ().-]+$/u;
const KIND = /^(?:tel|mailto):/u;

function hrefOf(where: string): string {
  const text = where.trim();
  if (PHONE.test(text)) {
    return `tel:${text}`;
  }
  return text.includes('@') && !text.includes('/') ? `mailto:${text}` : withScheme(text);
}
function whereOf(href: string): string {
  return href.replace(KIND, '');
}

/** One more line, with nothing in it. */
export function oneMore(contacts: ContactForm[]): ContactForm[] {
  const id = Math.max(-1, ...contacts.map((contact) => contact.id)) + 1;
  return [...contacts, { id, label: '', where: '' }];
}

/** Empty is not wrong yet. */
export function isWrongContact(where: string): boolean {
  return where.trim() !== '' && !isSafeLink(hrefOf(where));
}
export function isWrongPage(address: string): boolean {
  const text = address.trim();
  return text !== '' && !isSafeLink(withScheme(text));
}

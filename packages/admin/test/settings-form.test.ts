import { SiteSettings } from '@website-assistant/core';
import { DEFAULT_LOOK } from '@website-assistant/core/look/choices';
import { describe, expect, it } from 'vitest';
import { firstModels, firstSettings, idFrom } from '../src/new-site/first-settings.ts';
import { originIn } from '../src/parts/typed.ts';
import {
  formOf,
  isWrongContact,
  isWrongPage,
  NO_TEXTS,
  oneMore,
  type SettingsForm,
  settingsFrom,
  withLanguage,
} from '../src/settings/settings-form.ts';

const SETTINGS: SiteSettings = {
  format: 1,
  name: 'Atelierul Lin',
  locale: 'ro',
  texts: {
    ro: {
      scope: 'Reparații.',
      suggestions: ['Cât costă?', 'Unde?'],
      fallback: 'Nu știu.',
      greeting: 'Bună!',
      button: 'Întreabă-ne',
      field: null,
    },
    en: {
      scope: 'Repairs.',
      suggestions: [],
      fallback: 'I do not know.',
      greeting: null,
      button: null,
      field: 'Your question',
    },
  },
  origins: ['https://www.example.com', 'https://example.com'],
  contacts: [
    { label: 'Sună-ne', href: 'tel:+40 700 000 000' },
    { label: 'Scrie-ne', href: 'mailto:salut@example.com' },
    { label: 'Pagina', href: 'https://example.com/contact' },
  ],
  privacyUrl: null,
  look: { ...DEFAULT_LOOK, side: 'left', corners: 4 },
  retentionDays: 30,
  models: { writer: 'claude-haiku', judge: 'claude-sonnet' },
  caps: { month: 10.5, day: 1, warnAt: 80 },
};

function saved(change: Partial<SettingsForm>): SiteSettings {
  return settingsFrom({ ...formOf(SETTINGS), ...change });
}

describe('the settings as somebody types them', () => {
  it('come back the same when nothing was typed', () => {
    expect(settingsFrom(formOf(SETTINGS))).toStrictEqual(SETTINGS);
  });

  it('take the address of a site from whatever somebody pastes', () => {
    const origins =
      ' www.example.com \n\nhttps://www.example.com/contact?a=1\nhttps://Shop.example.com/';
    expect(saved({ origins }).origins).toStrictEqual([
      'https://www.example.com',
      'https://shop.example.com',
    ]);
    expect(originIn('http://localhost:4400/page')).toBe('http://localhost:4400');
    expect(['http://example.com', 'not an address', ''].map((one) => originIn(one))).toStrictEqual([
      null,
      null,
      null,
    ]);
  });

  it('know a phone number, an e-mail address and a page from each other', () => {
    const typed = ['0722 123 456', 'ana@example.com', 'example.com/contact', 'https://x.ro/@ana'];
    const contacts = typed.map((where, id) => ({ id, label: 'x', where }));
    expect(saved({ contacts }).contacts.map(({ href }) => href)).toStrictEqual([
      'tel:0722 123 456',
      'mailto:ana@example.com',
      'https://example.com/contact',
      'https://x.ro/@ana',
    ]);
    expect(['', '0722', 'ana@example.com'].filter((where) => isWrongContact(where))).toStrictEqual(
      [],
    );
    expect(
      ['12', 'call us', 'script:alert(1)', '---'].filter((one) => !isWrongContact(one)),
    ).toStrictEqual([]);
  });

  it('can do without a privacy policy, but not with something else in its place', () => {
    expect(saved({ privacyUrl: ' ' }).privacyUrl).toBeNull();
    expect(saved({ privacyUrl: 'example.com/privacy' }).privacyUrl).toBe(
      'https://example.com/privacy',
    );
    expect(isWrongPage('soon to come')).toBe(true);
  });

  it('keep the languages in the same order, so that the same is the same', () => {
    const { texts } = formOf(SETTINGS);
    const without = withLanguage(texts, 'ro');
    expect(Object.keys(without)).toStrictEqual(['en']);
    expect(Object.keys(withLanguage(without, 'ro', NO_TEXTS))).toStrictEqual(['ro', 'en']);
  });

  it('give each new contact a line of its own', () => {
    const { contacts } = formOf(SETTINGS);
    const [, second] = contacts;
    expect(oneMore(contacts.slice(0, 2)).map(({ id }) => id)).toStrictEqual([0, 1, 2]);
    expect(oneMore([second].filter((one) => one !== undefined)).map(({ id }) => id)).toStrictEqual([
      1, 2,
    ]);
    expect(oneMore([]).map(({ id }) => id)).toStrictEqual([0]);
  });
});

describe('a new site', () => {
  it('starts with settings that the server accepts, in its own language', () => {
    const first = firstSettings({
      name: 'Atelierul Lin',
      origin: 'https://example.com',
      locale: 'ro',
      models: { writer: 'claude-haiku', judge: 'claude-haiku-thinking' },
    });
    expect(SiteSettings.parse(first)).toStrictEqual(first);
    expect(first.texts.ro?.scope).toBe('Îți răspund la întrebări despre Atelierul Lin.');
  });

  it('gets the first model that has its key, with the one that checks it best', () => {
    const model = { name: '', price: { in: 0, out: 0 } };
    const models = [
      { ...model, id: 'claude', provider: 'anthropic' as const, judge: 'claude-slow' },
      { ...model, id: 'luna', provider: 'openai' as const, judge: 'luna' },
    ];
    const keys = [{ provider: 'openai' as const, canBeOpened: true }];
    expect(firstModels({ models, keys })).toStrictEqual({ writer: 'luna', judge: 'luna' });
    expect(firstModels({ models, keys: [] })).toStrictEqual({
      writer: 'claude',
      judge: 'claude-slow',
    });
    expect(firstModels({ models: [], keys })).toBeNull();
  });

  it.each([
    ['Atelierul Lin', 'atelierul-lin'],
    ['  Brașov & Țara Bârsei!  ', 'brasov-tara-barsei'],
    ['Кафе', 'site'],
    ['a'.repeat(80), 'a'.repeat(40)],
  ])('called "%s" is "%s" in addresses', (name, id) => {
    expect(idFrom(name)).toBe(id);
  });
});

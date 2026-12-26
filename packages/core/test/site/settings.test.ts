import { describe, expect, it } from 'vitest';
import { parse } from '../../src/shared/valid.ts';
import { SiteId, SiteSettings } from '../../src/site/settings.ts';
import { sampleSettings } from '../../testing/index.ts';

/** A link that would open a page of its own making. */
const SCRIPT = 'data:text/html,<script></script>';

describe('the settings of a site', () => {
  it.each([
    ['name', { name: ' ' }],
    ['name', { name: '\u200B' }],
    ['name', { name: 'a'.repeat(81) }],
    ['origins.0', { origins: ['http://example.test'] }],
    ['origins.0', { origins: ['https://example.test/page'] }],
    ['origins.0', { origins: ['https://*.example.test'] }],
    ['origins.1', { origins: ['https://example.test', '*'] }],
    ['contacts.0.href', { contacts: [{ label: 'Chat', href: SCRIPT }] }],
    ['contacts.0.href', { contacts: [{ label: 'Site', href: 'http://example.test' }] }],
    ['contacts.0.label', { contacts: [{ label: '', href: 'tel:112' }] }],
    ['privacyUrl', { privacyUrl: SCRIPT }],
    ['look.colors.accent', { look: { colors: { accent: 'red;}' } } }],
    ['retentionDays', { retentionDays: 0 }],
    ['retentionDays', { retentionDays: 366 }],
    ['caps.month', { caps: { month: -1, day: 1, warnAt: 80 } }],
    ['caps.day', { caps: { month: 5, day: Infinity, warnAt: 80 } }],
    ['caps.warnAt', { caps: { month: 5, day: 1, warnAt: 0 } }],
    ['texts', { locale: 'en' }],
  ])('are refused with a wrong "%s": %o', (path, wrong) => {
    const settings = { ...sampleSettings(), ...wrong };
    expect(() => parse(SiteSettings, settings)).toThrow(`not valid: ${path}`);
  });

  it('stay as they were sent', () => {
    const settings = sampleSettings({
      origins: ['https://www.example.test:8443', 'http://localhost:3000'],
      contacts: [
        { label: 'E-mail', href: 'mailto:ana@example.test' },
        { label: 'Telefon', href: 'tel:+40 700 000 011' },
      ],
      privacyUrl: 'https://example.test/confidentialitate',
      retentionDays: 365,
      caps: { month: 0, day: 0, warnAt: 100 },
    });
    expect(parse(SiteSettings, settings)).toStrictEqual(settings);
  });

  it.each(['', 'Shop', 'a b', 'a/b', 'a'.repeat(41)])('do not go with the name %j', (id) => {
    expect(() => parse(SiteId, id)).toThrow('not valid');
  });
});

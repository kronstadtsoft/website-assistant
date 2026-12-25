import { describe, expect, it } from 'vitest';
import { parse } from '../../src/shared/valid.ts';
import { WebsiteSettings } from '../../src/website/settings.ts';

function settingsWith(more: { address?: string; leaveOut?: string[] }): WebsiteSettings {
  const settings = { address: 'https://shop.ro/', leaveOut: [], rhythm: 'day', ...more };
  return parse(WebsiteSettings, settings);
}

describe('the settings of a website', () => {
  it('have its address as pages are written', () => {
    expect(settingsWith({ address: ' http://Shop.ro/ro/#sus ' }).address).toBe(
      'https://shop.ro/ro/',
    );
  });

  it.each(['shop.ro', 'tel:+40700000011', 'https://', `https://shop.ro/${'a'.repeat(500)}`])(
    'refuse %s as an address',
    (address) => {
      expect(() => settingsWith({ address })).toThrow('not valid: address');
    },
  );

  it('have paths for what is left out', () => {
    expect(settingsWith({ leaveOut: [' /blog/* ', '/băuturi'] }).leaveOut).toStrictEqual([
      '/blog/*',
      '/b%C4%83uturi',
    ]);
  });

  it.each(['blog', '', '/a*b'])('refuse "%s" as such a path', (rule) => {
    expect(() => settingsWith({ leaveOut: [rule] })).toThrow('not valid: leaveOut.0');
  });

  it('stay the same when they are read again', () => {
    const settings = settingsWith({
      address: `https://shop.ro/${'ă'.repeat(70)}/?a=b#c`,
      leaveOut: ['/blog/*', '/ș ț', '/p?id=5/', '/%2Ab'],
    });
    expect(settingsWith(settings)).toStrictEqual(settings);
  });
});

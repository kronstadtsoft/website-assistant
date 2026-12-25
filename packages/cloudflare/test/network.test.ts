import { describe, expect, it } from 'vitest';
import { networkOf } from '../src/platform/limits.ts';

describe(networkOf, () => {
  it.each([
    ['192.0.2.1', '192.0.2.1'],
    ['::ffff:192.0.2.1', '192.0.2.1'],
    ['2001:db8::1', '2001:db8:0:0'],
    ['2001:0DB8:0001:0002:0003:4:5:6', '2001:db8:1:2'],
    ['2001:db8:1:2::', '2001:db8:1:2'],
    ['::1', '0:0:0:0'],
  ])('the network of %s is %s', (address, network) => {
    const headers = { 'CF-Connecting-IP': address };
    expect(networkOf(new Request('http://localhost', { headers }))).toBe(network);
  });

  it('without an address, all requests count as one network', () => {
    expect(networkOf(new Request('http://localhost'))).toBe('unknown');
  });
});

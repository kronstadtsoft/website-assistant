// How much somebody may ask for, and who counts as the same somebody.
import type { RateLimit } from '@cloudflare/workers-types';
import type { LimitKind, RateLimiter } from '@website-assistant/core';

const GROUPS = 8;
/** An IPv6 customer has billions of addresses that share the first half. */
const GROUPS_OF_NETWORK = 4;

/** How many calls each limit allows is set in the settings of the Worker. */
export function rateLimiter(limits: Record<LimitKind, RateLimit>): RateLimiter {
  return { allow: async (kind, key) => isWithin(limits[kind], key) };
}

export async function isWithin(limit: RateLimit, key: string): Promise<boolean> {
  const { success } = await limit.limit({ key });
  return success;
}

/** Where a request comes from, as far as the limits care. Cloudflare sets this header itself. */
export function networkOf(request: Request): string {
  return networkOfAddress(request.headers.get('cf-connecting-ip') ?? 'unknown');
}

function networkOfAddress(address: string): string {
  if (!address.includes(':')) {
    return address;
  }
  const mapped = /^::ffff:(?<ipv4>\d+\.\d+\.\d+\.\d+)$/iu.exec(address)?.groups?.['ipv4'];
  return (
    mapped ??
    groupsOf(address)
      .slice(0, GROUPS_OF_NETWORK)
      .map((group) => group.replace(/^0+(?=.)/u, ''))
      .join(':')
  );
}

/** All eight groups. "::" stands for as many zeros as are missing. */
function groupsOf(address: string): string[] {
  const [left = [], right = []] = address
    .toLowerCase()
    .split('::')
    .map((side) => side.split(':').filter((group) => group !== ''));
  const missing = Math.max(0, GROUPS - left.length - right.length);
  return [...left, ...Array.from({ length: missing }, () => '0'), ...right];
}

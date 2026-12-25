import { isUnder, pathIn } from '@website-assistant/core/website-address';

/** An address as people read it: "/știri" and not "/%C8%99tiri". */
export function readable(address: string): string {
  try {
    return decodeURI(address);
  } catch {
    // Some websites write their addresses in an older way, which has no letters to show.
    return address;
  }
}

/** How a page is called. One of an earlier address, which is used until the new website was read, says where it is. */
export function nameOf(url: string, website: string): string {
  const path = readable(pathIn(url));
  return isUnder(website, url) ? path : `${new URL(url).host}${path}`;
}

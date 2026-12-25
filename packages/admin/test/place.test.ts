import type { Person } from '@website-assistant/core';
import { describe, expect, it } from 'vitest';
import type { Company, Me } from '../src/server/session.ts';
import { AT_THE_DOOR, type Place, placeAfter, type Standing } from '../src/sign-in/place.ts';

function company(email: string): Company {
  return { email, signOutAt: '/out' };
}
function signedIn(id: string, more: Partial<Me> = {}): Me {
  const person: Person = { id, name: id, role: 'editor', access: 1 };
  return { person, company: null, rights: ['read'], ...more };
}
function standing(place: Exclude<Place, 'door'>, me: Me): Standing {
  return { place, me };
}
const ANA = signedIn('ana');
const NOBODY = { person: null, company: null };

describe('where somebody stands', () => {
  it('is at the door until the server knows them', () => {
    expect(placeAfter(AT_THE_DOOR, 'silent')).toBe(AT_THE_DOOR);
    expect(placeAfter(AT_THE_DOOR, NOBODY)).toBe(AT_THE_DOOR);
    expect(placeAfter(AT_THE_DOOR, ANA)).toStrictEqual(standing('in', ANA));
  });

  it('follows what the server says about them', () => {
    const inside = standing('in', ANA);
    expect(placeAfter(inside, ANA)).toBe(inside);
    const promoted = signedIn('ana', { rights: ['read', 'people'] });
    expect(placeAfter(inside, promoted)).toStrictEqual(standing('in', promoted));
  });

  it('is away when the session ends, and in again only when the server says so', () => {
    const away = placeAfter(standing('in', ANA), NOBODY);
    expect(away).toStrictEqual(standing('away', ANA));
    expect(placeAfter(away, NOBODY)).toBe(away);
    expect(placeAfter(away, 'silent')).toBe(away);
    expect(placeAfter(away, ANA)).toStrictEqual(standing('in', ANA));
  });

  it('does not change while the network or the server fails', () => {
    const inside = standing('in', ANA);
    expect(placeAfter(inside, 'silent')).toBe(inside);
  });

  it('never belongs to somebody else', () => {
    const other = standing('somebody else', ANA);
    expect(placeAfter(standing('in', ANA), signedIn('ion'))).toStrictEqual(other);
    expect(placeAfter(standing('away', ANA), signedIn('ion'))).toStrictEqual(other);
  });

  it('is nobody else’s again until the page starts again, whoever signs in from another tab', () => {
    const other = standing('somebody else', ANA);
    for (const now of [ANA, signedIn('ion'), NOBODY, 'silent'] as const) {
      expect(placeAfter(other, now)).toBe(other);
    }
  });

  it('is known by the address when a company signs its people in', () => {
    const ana = signedIn('ana', { company: company('ana@x.ro') });
    const removed = { person: null, company: company('ana@x.ro') };
    expect(placeAfter(standing('in', ana), removed)).toStrictEqual(standing('away', ana));
    const stranger = { person: null, company: company('ion@x.ro') };
    expect(placeAfter(standing('away', ana), stranger).place).toBe('somebody else');
  });
});

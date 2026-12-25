import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { Member, NewMember, Role, Staff } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { staff } from '../server/server.ts';

export const PEOPLE = ['people'];

export function usePeople(): UseQueryResult<Member[]> {
  return useQuery({
    queryKey: PEOPLE,
    queryFn: async () => parseResponse(staff.people.$get()),
  });
}

/** What goes into the link for somebody who was invited. */
export type Invitation = Awaited<ReturnType<Staff['people']['reset']>>;
/** Somebody as this page has shown them. The server refuses a change to anybody who has changed since. */
export type Seen = Pick<Member, 'id' | 'access'>;

export async function invite(member: NewMember): Promise<Invitation> {
  return parseResponse(staff.people.$post({ json: member }));
}
export async function reset({ id, access }: Seen): Promise<Invitation> {
  const json = { expected: access };
  return parseResponse(staff.people[':person'].reset.$post({ param: { person: id }, json }));
}
export async function changeRole({ member, role }: { member: Seen; role: Role }): Promise<void> {
  const json = { expected: member.access, role };
  await parseResponse(staff.people[':person'].role.$put({ param: { person: member.id }, json }));
}
export async function remove(id: string): Promise<void> {
  await parseResponse(staff.people[':person'].$delete({ param: { person: id } }));
}

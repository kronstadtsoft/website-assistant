// Who can sign in to an installation, for the commands on the operator's computer.
import type { PeopleStore } from '@website-assistant/core';
import { createDatabase, type Sql } from '@website-assistant/database';
import { WORKSPACE } from '../src/platform/settings.ts';

export function peopleIn(sql: Sql): PeopleStore {
  return createDatabase(sql, WORKSPACE).people;
}

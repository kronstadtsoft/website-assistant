// A whole installation in memory, with one site, one published text and everything that works on them.
import { createDatabase, type Sql } from '@website-assistant/database';
import { memoryDatabase } from '@website-assistant/database/testing';
import { demoModel } from '../../src/answer/demo-model.ts';
import { type BackOffice, createBackOffice } from '../../src/back-office.ts';
import { createDeletions, type Deletions } from '../../src/backup/deletions.ts';
import type { Database } from '../../src/database.ts';
import type { Draft } from '../../src/knowledge/draft.ts';
import type { Person, Role } from '../../src/people/roles.ts';
import type { Staff } from '../../src/staff/staff.ts';
import { givenOwner, givenPerson, publicTexts } from '../contract/given.ts';
import { answererWith, sampleDraft, sampleSettings, type TestParts, testParts } from '../index.ts';

export const SITE = 'shop';
/** The text that visitors get in a new shop. */
export const TEXT = 'hours';

/** Everything over the same parts. `reopen` gives another installation in which some of them are new. */
export class Shop {
  readonly parts: TestParts;
  readonly owner: Person;
  readonly office: BackOffice;
  readonly staff: Staff;
  readonly deletions: Deletions;

  constructor(parts: TestParts, owner: Person) {
    this.parts = parts;
    this.owner = owner;
    this.office = createBackOffice(parts);
    this.staff = this.office.staffFor(owner);
    this.deletions = createDeletions(parts.files.deleted);
  }

  /** The desk of a new colleague with this role. */
  async staffAs(role: Role): Promise<Staff> {
    const id = this.parts.ids.id();
    const { database, clock } = this.parts;
    const colleague = await givenPerson(database, this.owner, { id, role, at: clock.now() });
    return this.office.staffFor(colleague);
  }

  /** The same installation with other parts. */
  with(parts: Partial<TestParts>): Shop {
    return new Shop({ ...this.parts, ...parts }, this.owner);
  }

  /** The same files with a new database, in which there is only its owner. */
  async reopen(parts: Partial<TestParts> = {}): Promise<Shop> {
    const database = await emptyDatabase();
    const owner = await givenOwner(database, 'eva', this.parts.clock.now());
    const answerer = answererWith(demoModel(), { database, clock: this.parts.clock });
    return new Shop({ ...this.parts, database, answerer, ...parts }, owner);
  }

  /** A new text that visitors get at once. */
  async publish(id: string, draft: Draft): Promise<void> {
    await this.staff.texts.create({ id, site: SITE, draft });
    await this.staff.texts.publish(id, 0, 1);
  }

  /** What visitors can be answered from at this moment. */
  async publicBodies(): Promise<string[]> {
    const { database, clock } = this.parts;
    const texts = await publicTexts(database, { now: clock.now() });
    return texts.map(({ body }) => body);
  }
}

async function emptyDatabase(sql?: Sql): Promise<Database> {
  return createDatabase(sql ?? (await memoryDatabase()), 'w');
}

/** With `sql`, a test can look at every call to the database. */
export async function openShop(body = 'unu', sql?: Sql): Promise<Shop> {
  const database = await emptyDatabase(sql);
  const parts = testParts(database);
  const shop = new Shop(parts, await givenOwner(database, 'ana', parts.clock.now()));
  await shop.staff.sites.create(SITE, sampleSettings());
  await shop.publish(TEXT, sampleDraft(body));
  return shop;
}

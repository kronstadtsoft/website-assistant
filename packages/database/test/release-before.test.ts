import { StoredSettings, withoutLook } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { sampleSettings } from '@website-assistant/core/testing';
import { openShop, SITE } from '@website-assistant/core/testing/shop/shop';
import { describe, expect, it } from 'vitest';
import { first, raw, sql, write } from '../src/sql.ts';
import { memoryDatabase } from '../src/testing.ts';

describe('the settings of a site', () => {
  it('can be read by the release before, and those that it saved by this one', async () => {
    const db = await memoryDatabase();
    const { parts } = await openShop('unu', db);
    const { sites } = parts.database;
    const row = must(await first(db, sql`select settings from site_version`));
    const before: unknown = JSON.parse(row.text('settings'));
    expect(before).toStrictEqual(withoutLook(sampleSettings()));

    await write(db, raw('update site_version set with_look = null'));
    const settings = StoredSettings.parse(before);
    expect(await sites.current(SITE)).toStrictEqual({ id: SITE, settings });
  });
});

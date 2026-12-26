import { forReleaseBefore, type Site } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { sampleSettings } from '@website-assistant/core/testing';
import { openShop, SITE } from '@website-assistant/core/testing/shop/shop';
import { beforeEach, describe, expect, it } from 'vitest';
import { first, type Sql, sql, write } from '../src/sql.ts';
import { memoryDatabase } from '../src/testing.ts';

describe('the settings of a site', () => {
  let db: Sql;
  let current: () => Promise<Site | null>;

  beforeEach(async () => {
    db = await memoryDatabase();
    const { parts } = await openShop('unu', db);
    current = async () => parts.database.sites.current(SITE);
  });

  async function saveAs(columns: { settings: object; with_look: object | null }): Promise<void> {
    const withLook = columns.with_look && JSON.stringify(columns.with_look);
    await write(
      db,
      sql`update site_version set settings = ${JSON.stringify(columns.settings)}, with_look = ${withLook}`,
    );
  }

  it('can be read by the release before', async () => {
    const row = must(await first(db, sql`select with_look from site_version`));
    const read: unknown = JSON.parse(row.text('with_look'));
    expect(read).toStrictEqual(forReleaseBefore(sampleSettings()));
  });

  it('are those of the release before, where that one saved them', async () => {
    const { look: _look, ...others } = sampleSettings();
    const old = forReleaseBefore(sampleSettings({ name: 'Înainte' }));
    await saveAs({ settings: { ...others, color: '#1b4332', side: 'left' }, with_look: old });
    expect(await current()).toMatchObject({
      settings: { name: 'Înainte', look: { header: 'accent', font: 'system' } },
    });
  });

  it('are those of version 0.2, where nobody has saved them since', async () => {
    const { look, ...others } = sampleSettings();
    await saveAs({ settings: { ...others, color: '#1b4332', side: 'left' }, with_look: null });
    const colors = { ...look.colors, accent: '#1b4332' };
    expect(await current()).toMatchObject({
      settings: { look: { ...look, colors, side: 'left' } },
    });
  });
});

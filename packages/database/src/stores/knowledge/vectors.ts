// What was learned about the texts that visitors get, for the search by meaning.
import type { Learned, VectorStore } from '@website-assistant/core';
import type { Row } from '../../row.ts';
import { all, anyOf, change, eachOf, type Sql, sql, write } from '../../sql.ts';
import { pack, unpack } from './packed.ts';
import { live, publishedOf, publishedTexts } from './published.ts';

export function createVectorStore(db: Sql, workspace: string): VectorStore {
  return {
    async ofSite(site, model) {
      const rows = await all(
        db,
        sql`select text_id, revision, packed from learned
          where workspace = ${workspace} and site = ${site} and model = ${model}`,
      );
      return rows.map((row) => learnedOf(row));
    },

    async sitesToLearn({ model, now, letters }) {
      const rows = await all(
        db,
        sql`select live.site from ${live(workspace, { now })}
          left join learned on learned.workspace = ${workspace} and learned.text_id = live.id
            and learned.revision = live.number and learned.model = ${model}
          group by live.site
          having sum(length(live.title) + length(live.body)) > ${letters}
            and count(learned.text_id) < count(*)
          order by live.site`,
      );
      return rows.map((row) => row.text('site'));
    },

    async missing(site, { model, now }) {
      const isNew = sql`not exists (select 1 from learned where workspace = ${workspace}
        and text_id = live.id and revision = live.number and model = ${model})`;
      const rows = await all(db, publishedTexts(workspace, { site, now, when: isNew }));
      return rows.map((row) => publishedOf(row));
    },

    async save(model, learned, now) {
      const ids = learned.map(({ textId }) => textId);
      const packed = learned.map(({ vectors, ...ref }) => ({ ...ref, packed: pack(vectors) }));
      await write(
        db,
        sql`insert into learned (workspace, text_id, site, revision, model, packed)
          select ${workspace}, live.id, live.site, live.number, ${model}, given.value ->> 'packed'
          from ${eachOf(db, packed)} as given
          join ${live(workspace, { now, ids: anyOf(db, ids) })}
            on live.id = given.value ->> 'textId'
            and live.number = cast(given.value ->> 'revision' as bigint)
          where true
          on conflict (workspace, text_id) do update set
            revision = excluded.revision, model = excluded.model, packed = excluded.packed`,
      );
    },

    async forget(now) {
      return change(
        db,
        sql`delete from learned where workspace = ${workspace} and not exists (
            select 1 from ${live(workspace, { now })}
            where live.id = learned.text_id and live.number = learned.revision
          ) returning text_id`,
      );
    },
  };
}

function learnedOf(row: Row): Learned {
  return {
    textId: row.text('text_id'),
    revision: row.number('revision'),
    vectors: unpack(row.text('packed')),
  };
}

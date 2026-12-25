import type { R2Bucket } from '@cloudflare/workers-types';
import type { BlobStore } from '@website-assistant/core';

/** R2 deletes at most this many files in one call. */
const MAX_REMOVED = 1000;

export function r2(bucket: R2Bucket): BlobStore {
  return {
    async read(name) {
      const file = await bucket.get(name);
      return file && new Uint8Array(await file.arrayBuffer());
    },

    async write(name, data) {
      await bucket.put(name, data);
    },

    async list(prefix, { before } = {}) {
      const names: string[] = [];
      let page = await bucket.list({ prefix });
      for (;;) {
        for (const { key } of page.objects) {
          if (before !== undefined && key >= before) {
            return names;
          }
          names.push(key);
        }
        if (!page.truncated) {
          return names;
        }
        page = await bucket.list({ prefix, cursor: page.cursor });
      }
    },

    async remove(names) {
      for (let start = 0; start < names.length; start += MAX_REMOVED) {
        await bucket.delete(names.slice(start, start + MAX_REMOVED));
      }
    },
  };
}

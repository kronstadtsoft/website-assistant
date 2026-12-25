// What staff decide about the website that the assistant reads.
import { z } from 'zod';
import { MAX_WEBSITE, RHYTHMS } from '../shared/values.ts';
import { ruleIn, websiteIn } from './address.ts';

/** A text as people type it. It is kept as `read` writes it, and refused when that finds no sense in it. */
function typed(read: (text: string) => string | null, mistake: string): z.ZodString {
  return z
    .string()
    .overwrite((text) => read(text) ?? '')
    .min(1, mistake);
}

export const WebsiteSettings = z.strictObject({
  /** The assistant reads this page and all that lies under it. */
  address: typed(websiteIn, 'must be an address such as https://www.example.com'),
  /** Pages that are not used. */
  leaveOut: z.array(typed(ruleIn, 'must be a path such as /blog/*')).max(MAX_WEBSITE.leaveOut),
  rhythm: z.enum(RHYTHMS),
});
export type WebsiteSettings = z.infer<typeof WebsiteSettings>;

// What the owner of a site can set. Stored as versions, so a change can be compared and taken back.
import { z } from 'zod';
import { Look } from '../look/look.ts';
import { written } from '../shared/valid.ts';
import {
  isOrigin,
  isSafeLink,
  LOCALES,
  type Locale,
  localeIn,
  localesOf,
  MAX_SETTINGS,
} from '../shared/values.ts';

const MAX_MODEL_ID = 40;

const Origin = z.string().refine(isOrigin, 'must be an address such as https://www.example.com');
const Link = z
  .string()
  .max(MAX_SETTINGS.link)
  .refine(isSafeLink, 'must start with https://, mailto: or tel:');
const Cap = z.number().min(0).max(MAX_SETTINGS.capUsd);

/** The name of a model in the list of the providers. A release can bring others, so the list is not here. */
const ModelId = written(MAX_MODEL_ID);
/** From how much of the month's cap people are told, in percent. */
const Percent = z.number().int().min(1).max(100);

const LocaleTexts = z.strictObject({
  /** One sentence: what the assistant can help with. */
  scope: written(MAX_SETTINGS.scope),
  suggestions: z.array(written(MAX_SETTINGS.suggestion)).max(MAX_SETTINGS.suggestions),
  /** Shown when the assistant has no answer. The model never writes it. */
  fallback: written(MAX_SETTINGS.fallback),
  /** Large at the top of a new chat, on the button that opens it, and in the field. Null: our own words. */
  greeting: written(MAX_SETTINGS.greeting).nullable().default(null),
  button: written(MAX_SETTINGS.button).nullable().default(null),
  field: written(MAX_SETTINGS.field).nullable().default(null),
});

export const SiteSettings = z
  .strictObject({
    format: z.literal(1),
    name: written(MAX_SETTINGS.name),
    locale: z.enum(LOCALES),
    texts: z.partialRecord(z.enum(LOCALES), LocaleTexts),
    origins: z.array(Origin).max(MAX_SETTINGS.origins),
    contacts: z
      .array(z.strictObject({ label: written(MAX_SETTINGS.contactLabel), href: Link }))
      .max(MAX_SETTINGS.contacts),
    privacyUrl: Link.nullable(),
    look: Look,
    retentionDays: z.number().int().min(1).max(MAX_SETTINGS.retentionDays),
    /** One writes the answers, the other one checks them. They can be the same. */
    models: z.strictObject({ writer: ModelId, judge: ModelId }),
    /** In USD. Paid calls stop when a cap is reached. */
    caps: z.strictObject({ month: Cap, day: Cap, warnAt: Percent }),
  })
  .refine((settings) => settings.texts[settings.locale] !== undefined, {
    path: ['texts'],
    error: 'the main language needs its texts',
  });
export type SiteSettings = z.infer<typeof SiteSettings>;

const WithoutLook = z.looseObject({ color: z.string(), side: z.string() });
/** What every site looked like then. The look of a new site can change, and theirs stays. */
const LOOK_WITHOUT_CHOICE = {
  font: 'system',
  corners: 16,
  header: 'plain',
  questions: 'headings',
  window: { width: 408, height: 680 },
};
/** As they are in the database. Up to version 0.2, a site had a colour and a corner in place of a look. */
export const StoredSettings = z.preprocess((stored) => {
  const old = WithoutLook.safeParse(stored);
  if (!old.success) {
    return stored;
  }
  const { color, side, ...others } = old.data;
  return { ...others, look: { ...LOOK_WITHOUT_CHOICE, colors: { accent: color }, side } };
}, SiteSettings);

/** What version 0.3 can read, so that whoever goes back to it still has every site, with what is nearest to its look. */
export function forReleaseBefore({ look, texts, ...others }: SiteSettings): object {
  const known = Object.entries(texts).map(
    ([locale, { greeting: _greeting, ...own }]) => [locale, own] as const,
  );
  return {
    ...others,
    texts: Object.fromEntries<object>(known),
    look: {
      ...look,
      font: look.font === 'modern' ? 'system' : look.font,
      header: look.header === 'light' ? 'accent' : look.header,
      questions: look.questions === 'bubble' ? 'bubbles' : look.questions,
    },
  };
}

/** The name of a site in addresses, such as `shop`. */
export const SiteId = z.string().regex(/^[a-z0-9-]{1,40}$/u);

/** The language to answer in: the one asked for if the site has it, otherwise the site's own. */
export function localeFor(settings: SiteSettings, wanted: string | null | undefined): Locale {
  return localeIn(wanted, localesOf(settings)) ?? settings.locale;
}

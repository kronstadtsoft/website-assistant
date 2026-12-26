// What the browser of a visitor gets to know about a site.
import { buttonCss } from '../look/css.ts';
import type { Look } from '../look/look.ts';
import { type Locale, localesOf, MAX_QUESTION } from '../shared/values.ts';
import type { SiteSettings } from '../site/settings.ts';
import type { Site } from '../site/site-store.ts';

/** What everybody may know about a site. Its colours and sizes are in a style sheet of their own. */
export interface PublicSite
  extends Pick<
    SiteSettings,
    'name' | 'locale' | 'texts' | 'contacts' | 'privacyUrl' | 'retentionDays'
  > {
  id: string;
  maxQuestion: number;
  look: Pick<Look, 'logo' | 'logoDark' | 'questions'>;
}

/** `files` is where pictures and fonts are, such as `/files/`. */
export function publicSite({ id, settings }: Site, files: string): PublicSite {
  const { name, locale, texts, contacts, privacyUrl, retentionDays, look } = settings;
  const { logo, logoDark, questions } = look;
  return {
    id,
    name,
    locale,
    texts,
    contacts,
    privacyUrl,
    retentionDays,
    maxQuestion: MAX_QUESTION,
    look: { logo: addressOf(logo, files), logoDark: addressOf(logoDark, files), questions },
  };
}

/** What the script on the customer's site must know. The server writes it into the script. */
export interface LoaderConfig extends Pick<SiteSettings, 'name' | 'locale'> {
  /** Where the chat is, such as https://chat.example.com. */
  origin: string;
  id: string;
  locales: Locale[];
  /** The words on the button, where the site has its own. */
  open: Partial<Record<Locale, string>>;
  look: Pick<Look, 'mode' | 'side' | 'offset'> &
    Look['button'] & {
      css: string;
      /** Of the window, in pixels. */
      width: number;
    };
}

export function loaderConfig(
  { id, settings }: Site,
  { origin, files }: { origin: string; files: string },
): LoaderConfig {
  const { name, locale, texts, look } = settings;
  const { mode, side, offset, button, window } = look;
  const locales = localesOf(settings);
  const own = locales.map((one) => [one, texts[one]?.button ?? null] as const);
  return {
    origin,
    id,
    name,
    locale,
    locales,
    open: Object.fromEntries(own.filter((pair): pair is [Locale, string] => pair[1] !== null)),
    look: {
      ...button,
      picture: addressOf(button.picture, files),
      mode,
      side,
      offset,
      width: window.width,
      css: buttonCss(look),
    },
  };
}

function addressOf(file: string | null, files: string): string | null {
  return file === null ? null : `${files}${file}`;
}

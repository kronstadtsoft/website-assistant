import { type Locale, MAX_QUESTION } from '../shared/values.ts';
import type { SiteSettings } from '../site/settings.ts';
import type { Site } from '../site/site-store.ts';

/** What everybody may know about a site. */
export interface PublicSite
  extends Pick<
    SiteSettings,
    'name' | 'locale' | 'texts' | 'contacts' | 'privacyUrl' | 'color' | 'retentionDays'
  > {
  id: string;
  maxQuestion: number;
}

export function publicSite({ id, settings }: Site): PublicSite {
  const { name, locale, texts, contacts, privacyUrl, color, retentionDays } = settings;
  return {
    id,
    name,
    locale,
    texts,
    contacts,
    privacyUrl,
    color,
    retentionDays,
    maxQuestion: MAX_QUESTION,
  };
}

/** What the script on the customer's site must know. The server writes it into the script. */
export interface LoaderConfig extends Pick<SiteSettings, 'name' | 'locale' | 'color' | 'side'> {
  /** Where the chat is, such as https://chat.example.com. */
  origin: string;
  id: string;
  locales: Locale[];
}

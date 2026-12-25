import type { JSX } from 'preact';
import type { View } from './view.ts';

/** Nothing, when the site has not said where its policy is. */
export function PrivacyLink({ view: { site, language } }: { view: View }): JSX.Element | null {
  return site.privacyUrl === null ? null : (
    <a href={site.privacyUrl} target="_blank" rel="noreferrer">
      {language.words.privacy}
    </a>
  );
}

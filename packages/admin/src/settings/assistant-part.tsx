import { LOCALES, type Locale, localesOf, MAX_SETTINGS } from '@website-assistant/core/values';
import { MESSAGES as CHAT_MESSAGES } from '@website-assistant/embed/messages';
import { WINDOW_MESSAGES } from '@website-assistant/embed/messages/window';
import type { ReactNode } from 'react';
import { MESSAGES, words } from '../messages/messages.ts';
import { Field } from '../parts/field.tsx';
import { GrowingText } from '../parts/growing-text.tsx';
import { LanguageSelect } from '../parts/language-select.tsx';
import { tooLong } from '../parts/too-long.ts';
import { linesOf } from '../parts/typed.ts';
import type { PartProps } from './part.ts';
import { NO_TEXTS, type TextsForm, withLanguage } from './settings-form.ts';

const ROWS = 3;

/** What the assistant is called, and the sentences that it does not make up. */
export function AssistantPart({ form, onChange }: PartProps): ReactNode {
  const { name, locale, texts } = form;
  /** The main language always has its texts. */
  function speakMainly(next: Locale): void {
    onChange({ locale: next, texts: withLanguage(texts, next, texts[next] ?? NO_TEXTS) });
  }
  return (
    <section className="part">
      <h2>{words.settings.assistant}</h2>
      <Field
        label={words.settings.fields.name}
        value={name}
        wrong={tooLong(name, MAX_SETTINGS.name)}
        onChange={(next) => onChange({ name: next })}
      />
      <LanguageSelect label={words.settings.fields.locale} value={locale} onChange={speakMainly} />
      {localesOf({ texts }).map((one) => (
        <Texts
          key={one}
          locale={one}
          texts={texts[one] ?? NO_TEXTS}
          onChange={(own) => onChange({ texts: withLanguage(texts, one, own) })}
        />
      ))}
      <div className="stack">
        {LOCALES.filter((one) => one !== locale).map((one) => (
          <label key={one} className="check">
            <input
              type="checkbox"
              checked={texts[one] !== undefined}
              onChange={({ target }) => {
                const own = target.checked ? NO_TEXTS : undefined;
                onChange({ texts: withLanguage(texts, one, own) });
              }}
            />
            {words.settings.alsoIn(MESSAGES[one].language)}
          </label>
        ))}
      </div>
    </section>
  );
}

function Texts({
  locale,
  texts,
  onChange,
}: {
  locale: Locale;
  texts: TextsForm;
  onChange: (texts: TextsForm) => void;
}): ReactNode {
  const { scope, suggestions, fallback, greeting, button, field } = texts;
  return (
    <fieldset className="group">
      <legend>{MESSAGES[locale].language}</legend>
      <GrowingText
        label={words.settings.scope}
        rows={2}
        value={scope}
        wrong={tooLong(scope, MAX_SETTINGS.scope)}
        onChange={(next) => onChange({ ...texts, scope: next })}
      />
      <GrowingText
        label={words.settings.suggestions(MAX_SETTINGS.suggestions)}
        rows={ROWS}
        value={suggestions}
        wrong={wrongIn(suggestions)}
        onChange={(next) => onChange({ ...texts, suggestions: next })}
        optional
      />
      <GrowingText
        label={words.settings.fallback}
        rows={2}
        value={fallback}
        wrong={tooLong(fallback, MAX_SETTINGS.fallback)}
        onChange={(next) => onChange({ ...texts, fallback: next })}
      />
      <Field
        label={words.settings.greeting}
        value={greeting}
        placeholder={CHAT_MESSAGES[locale].hello}
        wrong={tooLong(greeting, MAX_SETTINGS.greeting)}
        onChange={(next) => onChange({ ...texts, greeting: next })}
        optional
      />
      <Field
        label={words.settings.button}
        value={button}
        placeholder={WINDOW_MESSAGES[locale].open}
        wrong={tooLong(button, MAX_SETTINGS.button)}
        onChange={(next) => onChange({ ...texts, button: next })}
        optional
      />
      <Field
        label={words.settings.field}
        value={field}
        placeholder={CHAT_MESSAGES[locale].question}
        wrong={tooLong(field, MAX_SETTINGS.field)}
        onChange={(next) => onChange({ ...texts, field: next })}
        optional
      />
    </fieldset>
  );
}

function wrongIn(suggestions: string): string | null {
  const lines = linesOf(suggestions);
  if (lines.length > MAX_SETTINGS.suggestions) {
    return words.settings.tooManySuggestions(MAX_SETTINGS.suggestions);
  }
  const longest = lines.toSorted((one, other) => other.length - one.length)[0] ?? '';
  return tooLong(longest, MAX_SETTINGS.suggestion);
}

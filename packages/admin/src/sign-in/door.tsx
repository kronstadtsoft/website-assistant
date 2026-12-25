import { LOCALES } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { locale, MESSAGES, speak } from '../messages/messages.ts';
import { useTitle } from '../parts/use-title.ts';

/** A page for somebody who is not in yet. */
export function Door({ title, children }: { title: string; children: ReactNode }): ReactNode {
  useTitle(title);
  return (
    <main className="door">
      <h1>{title}</h1>
      {children}
      <footer>
        {LOCALES.filter((other) => other !== locale).map((other) => (
          <button key={other} type="button" lang={other} onClick={() => speak(other)}>
            {MESSAGES[other].language}
          </button>
        ))}
      </footer>
    </main>
  );
}

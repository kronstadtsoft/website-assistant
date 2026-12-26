import type { JSX } from 'preact';
import { Composer } from './composer.tsx';
import { Header } from './header.tsx';
import { isInPage } from './host-page.ts';
import { Intro } from './intro.tsx';
import { RemoveQuestion } from './removal.tsx';
import { Turn } from './turn.tsx';
import type { View } from './view.ts';

/** The whole chat, from the name of the site to the field for the question. */
export function Chat({ view }: { view: View }): JSX.Element {
  const { site, language, state, conversation } = view;
  const { words } = language;
  const phases = [
    state.turns.length === 0 && 'start',
    state.isBusy && 'busy',
    isInPage && 'in-page',
  ].filter(Boolean);
  return (
    <div class={['chat', site.look.questions, ...phases].join(' ')}>
      <Header view={view} />
      <div class="sheet">
        {state.isRemovalOpen && <RemoveQuestion view={view} />}
        <main class="log" aria-label={words.assistant} tabIndex={-1}>
          <Intro view={view} />
          {state.turns.map((turn) => (
            <Turn key={turn.id} view={view} turn={turn} />
          ))}
          <div class="space" />
        </main>
        {state.below !== null && (
          <div class="edge">
            <button type="button" class="below" onClick={() => conversation.showBelow()}>
              {words.newAnswer}
            </button>
          </div>
        )}
        <output class="hidden">{state.spoken}</output>
        <Composer view={view} />
      </div>
    </div>
  );
}

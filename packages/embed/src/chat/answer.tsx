import type { TurnView } from '@website-assistant/core';
import type { JSX } from 'preact';
import { Contacts } from './contacts.tsx';
import { Icon } from './icon.tsx';
import { contactsFor, isAnswered, textOf } from './language.ts';
import { Sources } from './sources.tsx';
import type { TurnProps } from './turn.tsx';

/** The public term for what a trained model wrote. Art. 50(2) of the AI Act asks for a mark that programs can read. */
const BY_AI = 'https://schema.org/TrainedAlgorithmicMediaDigitalSource';

interface AnswerProps extends TurnProps {
  answer: TurnView;
}

export function Answer({ view, turn, answer }: AnswerProps): JSX.Element {
  const { site, language, conversation } = view;
  const { words } = language;
  const text = textOf(turn, language);
  if (isAnswered(answer)) {
    return (
      <>
        <p class="answer" itemScope itemType="https://schema.org/Answer">
          <link itemProp="digitalSourceType" href={BY_AI} />
          <span itemProp="text">{text}</span>
        </p>
        <Sources sources={answer.sources} words={words} />
        <div class="rating">
          {[true, false].map((value) => {
            const isChosen = answer.helpful === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={isChosen}
                onClick={() => {
                  // Pressing the chosen one again takes the rating back.
                  void conversation.rate(turn, isChosen ? null : value);
                }}
              >
                <Icon name={value ? 'good' : 'bad'} />
                {value ? words.helpful : words.unhelpful}
              </button>
            );
          })}
        </div>
      </>
    );
  }
  return (
    <>
      <p class="answer">{text}</p>
      <Contacts contacts={contactsFor(turn, site)} label={words.contact} />
    </>
  );
}

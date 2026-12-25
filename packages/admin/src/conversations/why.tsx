import { Link } from '@tanstack/react-router';
import type {
  CheckedSentence,
  DecisionRecord,
  Reason,
  SentenceCheck,
} from '@website-assistant/core';
import { ON_SCREEN, UNCONFIRMED } from '@website-assistant/core/values';
import { type ReactNode, useState } from 'react';
import { words } from '../messages/messages.ts';
import { State, type Tone } from '../parts/state.tsx';
import { useMay } from '../server/session.ts';
import { inOrder } from './in-order.ts';
import { Steps } from './steps.tsx';

type Source = DecisionRecord['sources'][number];

/** Where staff see what an answer came from. */
const PLACES = {
  text: '/sites/$site/texts/$id',
  page: '/sites/$site/website/$id',
} as const;

/** Staff can do something about these: the text is missing. */
const NEEDS_TEXT = new Set<Reason>(['not in the texts', 'no texts']);
const TONES: Record<SentenceCheck, Tone> = {
  passed: 'live',
  exact: 'live',
  'not supported': 'bad',
  'no source': 'bad',
  'not confirmed': 'wait',
  'not checked': 'none',
};

/**
 * Why the assistant answered as it did, and what to correct. The steps are loaded only when somebody opens this: a
 * conversation can have 200 questions.
 */
export function Why({
  site,
  record,
  startsOpen,
}: {
  site: string;
  record: DecisionRecord;
  startsOpen: boolean;
}): ReactNode {
  const [isOpen, setIsOpen] = useState(startsOpen);
  return (
    <details open={isOpen} onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>{words.conversations.why}</summary>
      {isOpen && <Reasons site={site} record={record} />}
    </details>
  );
}

function Reasons({ site, record }: { site: string; record: DecisionRecord }): ReactNode {
  const { reason, sentences, sources, texts } = record;
  const mayWrite = useMay('knowledge');
  return (
    <div className="why">
      <p>
        {words.conversations.reasons[reason]}{' '}
        {mayWrite && NEEDS_TEXT.has(reason) && (
          <Link to="/sites/$site/texts/new" params={{ site }}>
            {words.conversations.write}
          </Link>
        )}
      </p>
      {sentences.length > 0 && <Sentences site={site} record={record} />}
      <section>
        <p className="soft">{words.conversations.considered(texts)}</p>
        {sources.length > 0 && <Closest site={site} sources={sources} />}
      </section>
      <Steps record={record} />
    </div>
  );
}

function Closest({ site, sources }: { site: string; sources: Source[] }): ReactNode {
  return (
    <>
      <h3>{words.conversations.closest}</h3>
      <ul className="chips">
        {sources.map((source) => (
          <li key={source.textId}>
            {source.kind === 'text' && source.revision === ON_SCREEN ? (
              <span>{source.title}</span>
            ) : (
              <Link to={PLACES[source.kind]} params={{ site, id: source.textId }}>
                {source.title}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Sentences({ site, record }: { site: string; record: DecisionRecord }): ReactNode {
  const hasHidden = [
    ...record.sentences.map(({ text }) => text),
    ...record.paragraphs.flatMap(({ about, words: read }) => [about, read]),
  ].some((text) => text.includes(UNCONFIRMED));
  return (
    <section>
      <h3>{words.conversations.sentences}</h3>
      <ol className="sentences">
        {inOrder(record.sentences).map(({ place, one }) => (
          <li key={place}>
            <p className="long">{one.text}</p>
            <Verdict site={site} sentence={one} />
            {(one.check === 'exact' ? one.from.slice(0, 1) : one.from).map((index) => (
              <Paragraph
                key={index}
                site={site}
                record={record}
                index={index}
                isAbove={one.check === 'exact'}
              />
            ))}
          </li>
        ))}
      </ol>
      {hasHidden && <p className="soft">{words.conversations.hidden(UNCONFIRMED)}</p>}
    </section>
  );
}

function Verdict({
  site,
  sentence: { check, problem },
}: {
  site: string;
  sentence: CheckedSentence;
}): ReactNode {
  const mayChange = useMay('settings');
  return (
    <p>
      <State tone={TONES[check]}>{words.conversations.checks[check]}</State>{' '}
      {check === 'not supported' && problem}
      {check === 'not confirmed' && words.conversations.confirm}{' '}
      {check === 'not confirmed' && mayChange && (
        <Link to="/sites/$site/settings" params={{ site }}>
          {words.conversations.toContacts}
        </Link>
      )}
    </p>
  );
}

/** What the model read when it wrote a sentence. */
function Paragraph({
  site,
  record: { paragraphs, sources },
  index,
  isAbove,
}: {
  site: string;
  record: DecisionRecord;
  index: number;
  /** Its words are the sentence itself. */
  isAbove: boolean;
}): ReactNode {
  const paragraph = paragraphs[index];
  if (!paragraph) {
    return null;
  }
  const source = sources.find(({ textId }) => textId === paragraph.textId);
  // The title alone stands under the paragraph already.
  const hasHeading = source !== undefined && paragraph.about !== source.title;
  return (
    <figure>
      {!isAbove && hasHeading && <p>{paragraph.about}</p>}
      {!isAbove && <blockquote>{paragraph.words}</blockquote>}
      {source ? (
        <Origin site={site} source={source} />
      ) : (
        <figcaption>{words.conversations.fromContacts}</figcaption>
      )}
    </figure>
  );
}

function Origin({ site, source }: { site: string; source: Source }): ReactNode {
  const mayWrite = useMay('knowledge');
  const { kind, textId: id, revision, title } = source;
  const isOnScreen = revision === ON_SCREEN;
  if (kind === 'page') {
    return (
      <figcaption>
        {`${title}, ${words.conversations.fromWebsite}. `}
        <Link to={PLACES[kind]} params={{ site, id }}>
          {words.conversations.seePage}
        </Link>
      </figcaption>
    );
  }
  const version = isOnScreen
    ? words.conversations.onScreen
    : words.texts.version(revision).toLowerCase();
  return (
    <figcaption>
      {`${title}, ${version}. `}
      {mayWrite && !isOnScreen && (
        <Link to={PLACES[kind]} params={{ site, id }}>
          {words.conversations.edit}
        </Link>
      )}
    </figcaption>
  );
}

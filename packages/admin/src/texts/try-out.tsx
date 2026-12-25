import type { Draft, Trial, TrialResult } from '@website-assistant/core';
import { MAX_QUESTION } from '@website-assistant/core/values';
import { type ReactNode, useState } from 'react';
import { Answer, Result } from '../conversations/result.tsx';
import { Why } from '../conversations/why.tsx';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Dialog } from '../parts/dialog.tsx';
import { Field } from '../parts/field.tsx';
import { Form } from '../parts/form.tsx';
import { explain } from '../server/refusal.ts';
import { type Sending, useSend } from '../server/use-send.ts';
import { isSame } from './draft-values.ts';
import { tryQuestion } from './texts-data.ts';

/** The text is the one on the screen. */
type Props = Omit<Trial, 'question'>;

/**
 * Shows what a visitor would get. The question stays for the next time, because people try, correct and try again. An
 * answer that was on its way when the window was closed is there when it opens again.
 */
export function TryOut({
  site,
  instead,
  disabled = false,
}: Props & { disabled?: boolean }): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const sending = useSend({ mutationFn: tryQuestion });
  return (
    <>
      <Button disabled={disabled} onPress={() => setIsOpen(true)}>
        {words.texts.tryOut}
      </Button>
      {isOpen && (
        <Dialog title={words.texts.tryOut} onClose={() => setIsOpen(false)}>
          <Trying trial={{ site, instead, question }} sending={sending} onChange={setQuestion} />
        </Dialog>
      )}
    </>
  );
}

function Trying({
  trial,
  sending: { mutate, isPending, variables, submittedAt, data, error },
  onChange,
}: {
  trial: Trial;
  sending: Sending<TrialResult, Trial>;
  onChange: (question: string) => void;
}): ReactNode {
  // An answer never stands under another question than its own, or beside another text on the screen.
  const isCurrent = !isPending && variables !== undefined && isSameTrial(trial, variables);
  const result = isCurrent ? data : undefined;
  return (
    <>
      <Form
        onSend={() => {
          mutate(trial);
        }}
        isBusy={isPending}
        wrong={isCurrent && error ? explain(error, words.texts.notAnswered) : null}
      >
        <Field
          label={words.conversations.question}
          maxLength={MAX_QUESTION}
          value={trial.question}
          onChange={(typed) => {
            if (!isPending) {
              onChange(typed);
            }
          }}
          startsHere
        />
        <div>
          <Button kind="main" disabled={trial.question.trim() === ''} isBusy={isPending}>
            {words.texts.ask}
          </Button>
        </div>
      </Form>
      <div className="trial">
        <output>
          {isPending && <p className="soft">{words.texts.answering}</p>}
          {result && (
            <>
              <Result outcome={result.outcome} />
              <Answer text={result.text} outcome={result.outcome} />
              <p className="soft">{words.texts.askedAt(day(submittedAt))}</p>
            </>
          )}
        </output>
        {result && (
          <Why
            site={trial.site}
            record={result.record}
            startsOpen={result.outcome !== 'answered'}
          />
        )}
      </div>
    </>
  );
}

function isSameTrial(one: Trial, other: Trial): boolean {
  return (
    one.site === other.site &&
    one.question === other.question &&
    one.instead?.id === other.instead?.id &&
    isSameDraft(one.instead?.draft, other.instead?.draft)
  );
}

function isSameDraft(one: Draft | undefined, other: Draft | undefined): boolean {
  return one && other ? isSame(one, other) : one === other;
}

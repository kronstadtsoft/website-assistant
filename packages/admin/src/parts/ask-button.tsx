import type { ReactNode } from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { useTalk } from './talk.ts';

/** A button that asks before it takes something away. */
export function AskButton({
  children,
  kind,
  isBusy,
  about,
  question,
  onYes,
}: Pick<ButtonProps, 'children' | 'kind' | 'isBusy' | 'about'> & {
  question: string;
  onYes: () => void;
}): ReactNode {
  const { ask } = useTalk();
  async function press(): Promise<void> {
    if (await ask({ text: question, yes: children, danger: true })) {
      onYes();
    }
  }
  return (
    <Button
      kind={kind}
      isBusy={isBusy}
      about={about}
      onPress={() => {
        void press();
      }}
    >
      {children}
    </Button>
  );
}

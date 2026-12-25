import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button, type ButtonProps } from './button.tsx';
import { useTalk } from './talk.ts';

export function CopyButton({
  text,
  children,
  kind,
}: Pick<ButtonProps, 'children' | 'kind'> & { text: string }): ReactNode {
  const { say } = useTalk();
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      say(words.general.copied);
    } catch {
      say(words.general.notCopied, 'bad');
    }
  }
  return (
    <Button
      kind={kind}
      onPress={() => {
        void copy();
      }}
    >
      {children}
    </Button>
  );
}

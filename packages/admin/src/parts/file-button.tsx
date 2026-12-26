import { type ReactNode, useRef } from 'react';
import { Button } from './button.tsx';

/** Lets somebody choose a file from their computer. */
export function FileButton({
  children,
  accept,
  about,
  isBusy,
  onFile,
}: {
  children: string;
  /** The kinds that the computer offers, such as `.woff2`. */
  accept: string;
  about?: string;
  isBusy: boolean;
  onFile: (file: File) => void;
}): ReactNode {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        onChange={({ target }) => {
          const [file] = target.files ?? [];
          // The same file can be chosen again, after it was corrected.
          target.value = '';
          if (file) {
            onFile(file);
          }
        }}
      />
      <Button about={about} isBusy={isBusy} onPress={() => input.current?.click()}>
        {children}
      </Button>
    </>
  );
}

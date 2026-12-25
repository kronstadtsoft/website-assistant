import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { isComplete } from './draft-values.ts';
import type { EditorState } from './use-editor.ts';
import type { HalfDate } from './use-half-date.ts';

/** A colleague saved a version in the meantime. Nothing else can be saved until this person has decided. */
export function Clash({
  editor: { editing, isBusy, save },
  dates,
  onCompare,
}: {
  editor: EditorState;
  dates: HalfDate;
  onCompare: (number: number) => void;
}): ReactNode {
  const { draft, clash } = editing;
  if (clash === null) {
    return null;
  }
  return (
    <div className="notice" role="alert">
      <p>{words.texts.conflict(clash)}</p>
      <Button onPress={() => onCompare(clash)}>{words.texts.compare(clash)}</Button>
      <Button
        disabled={!isComplete(draft)}
        isBusy={isBusy}
        onPress={() => {
          if (!dates.stopsHere()) {
            save({ isPublic: false, over: clash });
          }
        }}
      >
        {words.texts.overwrite}
      </Button>
    </div>
  );
}

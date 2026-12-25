import { type ReactNode, useRef, useState } from 'react';
import { words } from '../messages/messages.ts';
import { useTitle } from '../parts/use-title.ts';
import { Stopped } from '../sites/stopped.tsx';
import { Clash } from './clash.tsx';
import { Compare } from './compare.tsx';
import { Decide } from './decide.tsx';
import { DraftForm } from './draft-form.tsx';
import { Rescue } from './rescue.tsx';
import { Restored } from './restored.tsx';
import { TextState } from './text-state.tsx';
import { type EditorProps, type EditorState, useEditor } from './use-editor.ts';
import { type HalfDate, useHalfDate } from './use-half-date.ts';
import { Versions } from './versions.tsx';

/** `otherwise` is for somebody who may no longer write, once nothing that they typed can be lost. */
export function Editor({
  mayWrite,
  otherwise,
  ...props
}: EditorProps & { mayWrite: boolean; otherwise: ReactNode }): ReactNode {
  const revisions = props.revisions.toSorted((one, other) => other.number - one.number);
  const [compared, setCompared] = useState<number | null>(null);
  const dates = useHalfDate(() => setCompared(null));
  const editor = useEditor({ ...props, revisions }, dates.clear);
  if (mayWrite) {
    return (
      <Desk
        site={props.site}
        id={props.id}
        text={props.text}
        revisions={revisions}
        editor={editor}
        dates={dates}
        compared={compared}
        onCompare={setCompared}
      />
    );
  }
  return editor.isDirty ? <Rescue draft={editor.editing.draft} /> : otherwise;
}

/** The text is on the left, as large as it can be. What can be done with it is on the right. */
function Desk({
  site,
  id,
  text,
  revisions,
  editor,
  dates,
  compared,
  onCompare,
}: EditorProps & {
  editor: EditorState;
  dates: HalfDate;
  /** The version that is compared with the screen. */
  compared: number | null;
  onCompare: (number: number | null) => void;
}): ReactNode {
  const { editing, take } = editor;
  const old = revisions.find(({ number }) => number === compared);
  const paper = useRef<HTMLDivElement>(null);
  useTitle(editing.draft.title.trim() || words.texts.newText);
  return (
    <div className="editor">
      <h1 className="hidden">{editing.known.draft.title || words.texts.newText}</h1>
      <div>
        <Stopped site={site} />
        {old && (
          <Compare
            key={old.number}
            old={old}
            draft={editing.draft}
            next={paper}
            isDirty={editor.isDirty}
            onBack={() => onCompare(null)}
            onUse={() => {
              take({ kind: 'took', revision: old });
              onCompare(null);
            }}
          />
        )}
        {/* It only hides, because a date that is half typed is nowhere but in its field. */}
        <div ref={paper} className="paper" tabIndex={-1} hidden={old !== undefined}>
          <DraftForm
            draft={editing.draft}
            dates={dates}
            onChange={(change) => take({ kind: 'typed', change })}
          />
        </div>
      </div>
      <aside>
        {text && (
          <p>
            <TextState text={text} />
          </p>
        )}
        <Clash editor={editor} dates={dates} onCompare={onCompare} />
        {text && <Restored text={text} editor={editor} />}
        <Decide site={site} id={id} text={text} editor={editor} dates={dates} />
        <Versions text={text} revisions={revisions} shown={compared} onShow={onCompare} />
      </aside>
    </div>
  );
}

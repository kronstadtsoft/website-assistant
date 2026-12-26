import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { FileButton } from '../parts/file-button.tsx';
import { useTalk } from '../parts/talk.ts';
import { useSend } from '../server/use-send.ts';
import { addFile, FILES } from './look-data.ts';
import { smallPicture } from './picture.ts';

export function PictureField({
  label,
  value,
  onDark = false,
  onChange,
}: {
  label: string;
  /** The name of the picture on the server. */
  value: string | null;
  /** It is made for a dark background. */
  onDark?: boolean;
  onChange: (value: string | null) => void;
}): ReactNode {
  const { say, failed } = useTalk();
  const { isPending, mutate } = useSend({
    mutationFn: async (file: File) => {
      const picture = await smallPicture(file);
      return picture && addFile(picture);
    },
    onSuccess: (added) => {
      if (added) {
        onChange(added.id);
      } else {
        say(words.look.badPicture, 'bad');
      }
    },
    onError: (error) => failed(error, words.look.notAdded),
  });
  return (
    <div className="field file">
      <span>{label}</span>
      <div className="row">
        {value !== null && (
          <img className={onDark ? 'on-dark' : undefined} src={`${FILES}${value}`} alt="" />
        )}
        <FileButton accept="image/*" about={label} isBusy={isPending} onFile={mutate}>
          {value === null ? words.look.add : words.look.replace}
        </FileButton>
        {value !== null && (
          <Button kind="quiet" about={label} isBusy={isPending} onPress={() => onChange(null)}>
            {words.look.remove}
          </Button>
        )}
      </div>
    </div>
  );
}

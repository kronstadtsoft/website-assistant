// A visitor who starts to write before going into the field.

type Key = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey'>;

/** A letter, the accent before one, or what was copied elsewhere. Not the space, which scrolls. */
export function isWriting({ key, ctrlKey, metaKey }: Key): boolean {
  if (ctrlKey || metaKey) {
    return key.toLowerCase() === 'v';
  }
  return key === 'Dead' || (key.length === 1 && key !== ' ');
}

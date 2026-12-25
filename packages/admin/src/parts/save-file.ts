const A_MOMENT = 60_000;

/** Gives somebody a file, as if they had pressed a link to it. */
export function saveFile(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Safari reads the file only a moment after the press.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, A_MOMENT);
}

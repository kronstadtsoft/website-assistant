// Any picture that the browser can show becomes a small PNG. So nothing else that was in the file gets to the visitors.
import { MAX_LOOK } from '@website-assistant/core/look/choices';

const HALF = 0.5;

/** Null when the browser cannot show it. */
export async function smallPicture(file: File): Promise<Blob | null> {
  try {
    const picture = new Image();
    picture.src = await addressOf(file);
    await picture.decode();
    // A drawing made of lines can have no size of its own.
    const { naturalWidth: width, naturalHeight: height } = picture;
    const longest = Math.max(width, height);
    return longest === 0 ? null : await drawnWithin(picture, Math.min(1, MAX_LOOK.side / longest));
  } catch {
    return null;
  }
}

/** Smaller each time, until it is light enough. */
async function drawnWithin(picture: HTMLImageElement, scale: number): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
  canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const drawn = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  return drawn && drawn.size > MAX_LOOK.picture ? drawnWithin(picture, scale * HALF) : drawn;
}

/** As text, because the panel lets no other kind of address show a picture. */
async function addressOf(file: File): Promise<string> {
  const data = new Uint8Array(await file.arrayBuffer());
  return `data:${file.type};base64,${data.toBase64()}`;
}

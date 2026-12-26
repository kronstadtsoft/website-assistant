// What the panel puts on its page to show a look.
import { type Telling, tellPreview } from './channel.ts';

export interface PreviewFrame extends Telling {
  element: HTMLElement;
}

export function createPreviewFrame(name: string): PreviewFrame {
  const element = document.createElement('iframe');
  element.title = name;
  element.src = '/preview';
  return { element, ...tellPreview() };
}

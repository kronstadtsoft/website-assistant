import type { LoaderConfig } from '@website-assistant/core';

const SVG = 'http://www.w3.org/2000/svg';
const ICONS: Record<LoaderConfig['look']['icon'] | 'close', string> = {
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  question:
    'M12 20a8 8 0 1 0-7-4l-1 4 4-1a8 8 0 0 0 4 1zM9.7 10a2.3 2.3 0 1 1 3.4 2c-.7.4-1.1.8-1.1 1.6M12 16v.1',
  spark: 'M12 3l2 6.5 6.5 2.5-6.5 2.5L12 21l-2-6.5L3.5 12 10 9.5z',
  headset: 'M4 14v-2a8 8 0 0 1 16 0v2M4 13h3v6H5a1 1 0 0 1-1-1zM20 13h-3v6h2a1 1 0 0 0 1-1z',
  close: 'M6 6l12 12M18 6L6 18',
};

/** The button on the page of the website. */
export function createOpenButton({
  look: { shape, icon, picture },
  words,
}: Pick<LoaderConfig, 'look'> & { words: { open: string } }): HTMLButtonElement {
  const button = createButton('button new', icon);
  if (picture !== null) {
    showPicture(button, picture);
  }
  if (shape === 'round') {
    button.classList.add('round');
    button.ariaLabel = words.open;
    button.title = words.open;
  } else {
    button.append(words.open);
  }
  button.ariaHasPopup = 'dialog';
  return button;
}

export function createButton(className: string, icon: keyof typeof ICONS): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.append(drawIcon(ICONS[icon]));
  return button;
}

/** The icon stays until the picture is there. Some websites do not let a page show pictures from elsewhere. */
function showPicture(button: HTMLElement, address: string): void {
  const picture = document.createElement('img');
  picture.alt = '';
  picture.addEventListener('load', () => {
    button.querySelector('svg')?.replaceWith(picture);
  });
  picture.src = address;
}

/** Built piece by piece, because some sites do not let a script turn text into a page. */
function drawIcon(lines: string): SVGElement {
  const icon = document.createElementNS(SVG, 'svg');
  const path = document.createElementNS(SVG, 'path');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.ariaHidden = 'true';
  path.setAttribute('d', lines);
  icon.append(path);
  return icon;
}

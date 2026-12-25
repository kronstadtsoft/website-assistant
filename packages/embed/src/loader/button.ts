const SVG = 'http://www.w3.org/2000/svg';
export const ICONS = {
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  close: 'M6 6l12 12M18 6L6 18',
};

export function createButton(className: string, icon: string, text = ''): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.append(drawIcon(icon), text);
  return button;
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

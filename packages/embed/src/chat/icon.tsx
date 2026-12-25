import type { JSX } from 'preact';

const PATHS = {
  close: 'M6 9l6 6 6-6',
  send: 'M12 19V5M6 11l6-6 6 6',
  page: 'M7 3h7l5 5v13H7zM14 3v5h5',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  out: 'M9 7h8v8M17 7L7 17',
};

export function Icon({ name }: { name: keyof typeof PATHS }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

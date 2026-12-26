import type { JSX } from 'preact';

const PATHS = {
  close: 'M6 9l6 6 6-6',
  send: 'M12 19V5M6 11l6-6 6 6',
  page: 'M7 3h7l5 5v13H7zM14 3v5h5',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  out: 'M9 7h8v8M17 7L7 17',
  good: 'M4 11h3.5v9H4zM7.5 11l3.6-7c1.700 0 2.600 1.200 2.300 2.700L13 10h5a2 2 0 0 1 2 2.400l-1.300 6A2 2 0 0 1 16.700 20H7.500',
  bad: 'M20 13h-3.500V4H20zM16.500 13l-3.600 7c-1.700 0-2.600-1.200-2.300-2.700L11 14H6a2 2 0 0 1-2-2.400l1.300-6A2 2 0 0 1 7.300 4h9.200',
};

export function Icon({ name }: { name: keyof typeof PATHS }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

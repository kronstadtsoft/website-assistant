// The panel chooses its language when it starts. The tests read it in English, on every computer.
import { vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => 'en' });
// Some tests draw a page. Nothing is measured there, so its fields can leave that to the browser.
vi.stubGlobal('CSS', { supports: () => true });
// Its dates are in the time of the computer. This place has a summer time, which has hours that never come.
vi.stubEnv('TZ', 'Europe/Bucharest');

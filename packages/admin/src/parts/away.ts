import { createContext } from 'react';

/** The session has ended and the sign-in is on top. Dialogs of the page close, and open again as they were. */
export const AwayContext = createContext(false);

// The chat page. It runs in an iframe on the site, or on its own in a tab.
import { createRequests } from '../connection/requests.ts';
import { openTabStorage } from '../storage.ts';
import { startChat } from './start-chat.tsx';

/** The address is `/c/<site>`. */
const id = location.pathname.split('/').at(2) ?? '';
startChat({ id, requests: createRequests(id), storage: openTabStorage() });

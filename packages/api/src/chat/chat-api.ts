// Everything that is public. It has its own address, apart from the panel.
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { answerErrors } from '../shared/errors.ts';
import { neverStored } from '../shared/guards.ts';
import { createPages, type Files } from './pages.ts';
import { createRequests, type RequestDeps } from './requests.ts';

export interface ChatApiDeps extends RequestDeps {
  files: Files;
  /** Keeps a note of an error that is not the fault of whoever asked. */
  failed: (error: Error) => void;
}

export function createChatApi(deps: ChatApiDeps): Hono {
  const api = new Hono();
  api.onError(answerErrors(deps.failed));
  // Other sites show the chat page and load the script, so these two headers are not for us.
  api.use(secureHeaders({ xFrameOptions: false, crossOriginResourcePolicy: false }), neverStored);
  api.get('/health', async (context) => {
    // Any site will do: the point is that the databases answer.
    await deps.chat.site('health');
    return context.json({ ok: true });
  });
  api.route('/', createPages(deps));
  api.route('/api', createRequests(deps));
  return api;
}

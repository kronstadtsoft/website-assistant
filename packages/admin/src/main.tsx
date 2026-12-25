import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { must } from '@website-assistant/core/must';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { locale } from './messages/messages.ts';
import { router } from './routes.ts';
import { createQueryClient } from './server/query-client.ts';
import './styles/index.css';

document.documentElement.lang = locale;
createRoot(must(document.querySelector('#app'))).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);

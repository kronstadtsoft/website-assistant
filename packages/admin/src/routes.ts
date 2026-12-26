// Which address shows which page. A page is loaded when somebody opens it, so the sign-in stays small.
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent as lazy,
  redirect,
} from '@tanstack/react-router';
import { filterIn } from './conversations/filter.ts';
import { BrokenPage } from './frame/broken-page.tsx';
import { Panel } from './frame/frame.tsx';
import { NotFound } from './frame/not-found.tsx';
import { pageFilterIn } from './website/page-filter.ts';

const root = createRootRoute({ notFoundComponent: NotFound });
const welcome = createRoute({
  getParentRoute: () => root,
  path: '/welcome',
  component: lazy(async () => import('./sign-in/welcome.tsx'), 'Welcome'),
});

/** Only for somebody who is signed in. */
const panel = createRoute({ getParentRoute: () => root, id: 'panel', component: Panel });
const pages = [
  createRoute({
    getParentRoute: () => panel,
    path: '/',
    component: lazy(async () => import('./frame/first-page.tsx'), 'FirstPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site',
    component: lazy(async () => import('./overview/overview-page.tsx'), 'OverviewPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/texts',
    component: lazy(async () => import('./texts/texts-page.tsx'), 'TextsPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/texts/new',
    /** A new text gets its identifier here, so that it stays the same text however often it is saved. */
    beforeLoad({ params: { site } }): void {
      const params = { site, id: crypto.randomUUID() };
      redirect({
        to: '/sites/$site/texts/$id',
        params,
        search: { isNew: true },
        replace: true,
        throw: true,
      });
    },
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/texts/$id',
    component: lazy(async () => import('./texts/text-page.tsx'), 'TextPage'),
    /** Until it is saved for the first time, the server does not know it. */
    validateSearch: ({ isNew }): { isNew?: boolean } => (isNew === true ? { isNew } : {}),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/website',
    component: lazy(async () => import('./website/website-page.tsx'), 'WebsitePage'),
    validateSearch: pageFilterIn,
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/website/$id',
    component: lazy(async () => import('./website/one-page.tsx'), 'OnePage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/conversations',
    component: lazy(
      async () => import('./conversations/conversations-page.tsx'),
      'ConversationsPage',
    ),
    validateSearch: filterIn,
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/conversations/$id',
    component: lazy(
      async () => import('./conversations/conversation-page.tsx'),
      'ConversationPage',
    ),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/settings',
    component: lazy(async () => import('./settings/settings-page.tsx'), 'SettingsPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/sites/$site/look',
    component: lazy(async () => import('./look/look-page.tsx'), 'LookPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/new',
    component: lazy(async () => import('./new-site/new-site-page.tsx'), 'NewSitePage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/ai',
    component: lazy(async () => import('./ai/ai-page.tsx'), 'AiPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/people',
    component: lazy(async () => import('./people/people-page.tsx'), 'PeoplePage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/alerts',
    component: lazy(async () => import('./alerts/alerts-page.tsx'), 'AlertsPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/history',
    component: lazy(async () => import('./history/history-page.tsx'), 'HistoryPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/backups',
    component: lazy(async () => import('./backups/backups-page.tsx'), 'BackupsPage'),
  }),
  createRoute({
    getParentRoute: () => panel,
    path: '/account',
    component: lazy(async () => import('./account/account-page.tsx'), 'AccountPage'),
  }),
] as const;

export const router = createRouter({
  routeTree: root.addChildren([welcome, panel.addChildren(pages)]),
  defaultErrorComponent: BrokenPage,
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

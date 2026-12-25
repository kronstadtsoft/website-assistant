// Only for a computer, for `pnpm dev` and the tests: one Wrangler process can show only one Worker, so this one passes
// everything on. Both Workers then use the same database, as they do on Cloudflare.
interface WithTimer extends Fetcher {
  scheduled: (at: { cron: string }) => Promise<{ outcome: string }>;
}
interface Env {
  CHAT: Fetcher;
  ADMIN: WithTimer;
  /** Given when Wrangler starts. */
  PANEL_PORT: string;
}

export default {
  async fetch(request, { CHAT, ADMIN, PANEL_PORT }) {
    const { port } = new URL(request.url);
    return port === PANEL_PORT ? ADMIN.fetch(request) : CHAT.fetch(request);
  },

  async scheduled({ cron }, { ADMIN }) {
    const { outcome } = await ADMIN.scheduled({ cron });
    if (outcome !== 'ok') {
      throw new Error(`the timer of the panel: ${outcome}`);
    }
  },
} satisfies ExportedHandler<Env>;

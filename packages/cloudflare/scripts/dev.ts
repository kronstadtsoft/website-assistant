// Starts everything on this computer: pnpm dev
// The demo model costs nothing, and it is no real one: it answers with sentences from the texts.
import path from 'node:path';
import process from 'node:process';
import { setTimeout as pause, setInterval as tick } from 'node:timers/promises';
import { finishFirstStart } from '../local/first-start.ts';
import { LOCAL_ADDRESSES as ADDRESSES, passOn, startDemoSite } from '../local/servers.ts';
import { writeLocalSettings } from '../local/settings.ts';
import { SCHEDULE, type Slot } from '../src/platform/schedule.ts';
import { build } from './build.ts';
import { writeMigrations } from './migrations.ts';
import { applyMigrations, LOCAL, startWorkers, wranglerSql } from './wrangler.ts';

const { site: SITE, chat: CHAT, panel: PANEL } = ADDRESSES;
const CHAT_PORT = portOf(CHAT);
const SETTINGS = path.join(import.meta.dirname, '../wrangler');
const TRIES = 120;
const BETWEEN_TRIES = 500;
const BY_HAND = 'stopped by hand';

async function main(): Promise<void> {
  // Before anything is written, so that a second `pnpm dev` stops here and changes nothing.
  const servers = [await startDemoSite(ADDRESSES), await passOn(PANEL, CHAT_PORT)];
  await Promise.all([writeMigrations(), writeLocalSettings(SETTINGS, ADDRESSES), build()]);
  await applyMigrations(LOCAL);

  const workers = startWorkers(CHAT_PORT, portOf(PANEL));
  const stopping = new AbortController();
  const { signal } = stopping;
  workers.on('exit', () => {
    stopping.abort(new Error('the Workers have stopped'));
  });
  for (const name of ['SIGINT', 'SIGTERM'] as const) {
    process.on(name, () => {
      stopping.abort(BY_HAND);
    });
  }

  try {
    await untilReady(signal);
    const link = await finishFirstStart(wranglerSql(LOCAL), fetch, PANEL);
    console.log(`
Site with the assistant:  ${SITE}
Panel:                    ${PANEL}  (in Chrome or Firefox)

${invitation(link)}
`);
    await Promise.all(SCHEDULE.map(async (slot) => runChores(slot, signal)));
  } catch (error) {
    if (signal.reason !== BY_HAND) {
      throw signal.aborted ? signal.reason : error;
    }
  } finally {
    workers.kill('SIGTERM');
    await Promise.all(servers.map(async (server) => server.close()));
  }
}

function invitation(link: string | null): string {
  return link === null
    ? `For another owner: pnpm add-owner --local --name … --email …`
    : `Your account in the panel. The link works once, for three days:\n${link}`;
}

/** Ends at once when the Workers have stopped, because another program has the port or because of a mistake in them. */
async function untilReady(signal: AbortSignal): Promise<void> {
  for (let tries = 0; tries < TRIES; tries++) {
    const ready = await Promise.all(
      [CHAT, PANEL].map(async (worker) => isAnswering(`${worker}/health`, signal)),
    );
    signal.throwIfAborted();
    if (ready.every(Boolean)) {
      return;
    }
    await pause(BETWEEN_TRIES, null, { signal });
  }
  throw new Error('the Workers did not start');
}

/** Cloudflare does this by itself. */
async function runChores({ cron, chores, every }: Slot, signal: AbortSignal): Promise<void> {
  const url = `${CHAT}/cdn-cgi/local/scheduled?cron=${encodeURIComponent(cron)}`;
  for await (const _ of tick(every, null, { signal })) {
    if (!(await isAnswering(url, signal)) && !signal.aborted) {
      console.error(`The timer could not ${chores.join(' or ')}.`);
    }
  }
}

async function isAnswering(url: string, signal: AbortSignal): Promise<boolean> {
  try {
    const { ok } = await fetch(url, { signal });
    return ok;
  } catch {
    return false;
  }
}

function portOf(address: string): number {
  return Number(new URL(address).port);
}

await main();

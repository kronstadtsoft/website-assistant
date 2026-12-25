// What a computer needs next to the Workers: a site with the assistant on it, and one address for each Worker.
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import { connect, createServer as createTcpServer, type Server, type Socket } from 'node:net';
import path from 'node:path';

const FIRST_PORT = 4400;

/** Three ports that follow each other. */
export interface Addresses {
  /** A customer's site, with the assistant on it. */
  site: string;
  chat: string;
  panel: string;
}

export function addressesFrom(port: number): Addresses {
  return {
    site: `http://localhost:${port}`,
    chat: `http://localhost:${port + 1}`,
    panel: `http://localhost:${port + 2}`,
  };
}

/** Where `pnpm dev` shows everything. */
export const LOCAL_ADDRESSES = addressesFrom(FIRST_PORT);

export interface LocalServer {
  /** Ends what is still open too. When this is done, another server can have the port. */
  close: () => Promise<void>;
}

const HTML = 'text/html; charset=utf-8';
/** The files of the site, by their addresses. */
const FILES = new Map([
  ['/', { name: 'index.html', type: HTML }],
  ['/inchirieri', { name: 'inchirieri.html', type: HTML }],
  ['/contact', { name: 'contact.html', type: HTML }],
  ['/style.css', { name: 'style.css', type: 'text/css; charset=utf-8' }],
]);
/** Sites have old addresses too, and links to pages that are gone. */
const MOVED = new Map([['/pagini/inchirieri.html', '/inchirieri']]);
const STATUS = { moved: 301, missing: 404 };

/** Fails when another program has the port. */
export async function startDemoSite(addresses: Addresses): Promise<LocalServer> {
  const site = createServer((request, response) => {
    void answer(new URL(request.url ?? '/', addresses.site).pathname, response, addresses);
  });
  return listening(site, addresses.site);
}

async function answer(
  pathname: string,
  response: ServerResponse,
  { chat, panel }: Addresses,
): Promise<void> {
  const file = FILES.get(pathname);
  if (file) {
    const text = await readFile(path.join(import.meta.dirname, 'site', file.name), 'utf8');
    response.setHeader('Content-Type', file.type);
    response.end(text.replaceAll('{{chat}}', chat).replaceAll('{{panel}}', panel));
    return;
  }
  const place = MOVED.get(pathname);
  if (place === undefined) {
    response.writeHead(STATUS.missing);
  } else {
    response.writeHead(STATUS.moved, { Location: place });
  }
  response.end();
}

/**
 * Wrangler has one port for all Workers. Whatever comes to this address goes there, and the Worker `local` sees by the
 * address which Worker was meant.
 */
export async function passOn(address: string, port: number): Promise<LocalServer> {
  const server = createTcpServer((browser) => {
    const workers = connect(port, 'localhost');
    endTogether(browser, workers);
    endTogether(workers, browser);
    browser.pipe(workers).pipe(browser);
  });
  return listening(server, address);
}

function endTogether(one: Socket, other: Socket): void {
  one.on('error', () => {
    other.destroy();
  });
  one.on('close', () => {
    other.destroy();
  });
}

async function listening(server: Server, address: string): Promise<LocalServer> {
  const open = new Set<Socket>();
  server.on('connection', (socket) => {
    open.add(socket);
    socket.on('close', () => {
      open.delete(socket);
    });
  });
  const { hostname, port } = new URL(address);
  server.listen(Number(port), hostname);
  await once(server, 'listening');
  return {
    async close() {
      const closed = once(server, 'close');
      server.close();
      // A browser keeps its connections open for the next request, and the server would wait for them.
      for (const socket of open) {
        socket.destroy();
      }
      await closed;
    },
  };
}

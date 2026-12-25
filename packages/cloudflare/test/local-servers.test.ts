import { once } from 'node:events';
import { createServer as createHttpServer } from 'node:http';
import { type AddressInfo, connect, createServer } from 'node:net';
import { describe, expect, it } from 'vitest';
import { addressesFrom, passOn, startDemoSite } from '../local/servers.ts';

async function freePort(): Promise<number> {
  const server = createServer().listen(0, 'localhost');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, 'close');
  return port;
}

describe('the servers of this computer', () => {
  it('pass a request on to the Workers, and their answer back', async () => {
    const workers = createHttpServer((request, response) => {
      response.setHeader('Content-Type', 'text/plain');
      response.end(`${request.headers.host} asked for ${request.url}`);
    }).listen(0, 'localhost');
    await once(workers, 'listening');
    const { port } = workers.address() as AddressInfo;
    const { panel } = addressesFrom(await freePort());
    const way = await passOn(panel, port);
    const answer = await fetch(`${panel}/health`);
    expect(await answer.text()).toBe(`${new URL(panel).host} asked for /health`);
    await way.close();
    workers.close();
  });

  it.each([
    { name: 'the site', start: startDemoSite },
    {
      name: 'the way to the Workers',
      start: async ({ site }: ReturnType<typeof addressesFrom>) => passOn(site, 1),
    },
  ])('$name gives its port back, also while a browser is connected', async ({ start }) => {
    const port = await freePort();
    const addresses = addressesFrom(port);
    const first = await start(addresses);
    const browser = connect(port, 'localhost');
    await once(browser, 'connect');
    await expect(startDemoSite(addresses)).rejects.toMatchObject({ code: 'EADDRINUSE' });
    await first.close();

    const second = await startDemoSite(addresses);
    const page = await fetch(addresses.site);
    expect(await page.text()).toContain(`${addresses.chat}/embed/demo.js`);
    const old = await fetch(`${addresses.site}/pagini/inchirieri.html`, { redirect: 'manual' });
    expect([old.status, old.headers.get('location')]).toStrictEqual([301, '/inchirieri']);
    expect(await fetch(`${addresses.site}/oferta-de-toamna`)).toHaveProperty('status', 404);
    await second.close();
  });
});

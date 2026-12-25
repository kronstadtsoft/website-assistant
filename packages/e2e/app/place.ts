// Everything that a test needs around the browser: both Workers, their data, and a customer's site.
import { type Demo, publishDemo, readDemo } from '@website-assistant/cloudflare/local/demo';
import {
  type Addresses,
  addressesFrom,
  type LocalServer,
  passOn,
  startDemoSite,
} from '@website-assistant/cloudflare/local/servers';
import { type Channel, openChannel } from '@website-assistant/cloudflare/testing/channel';
import {
  type Installation,
  settings,
  startInstallation,
} from '@website-assistant/cloudflare/testing/installation';

export interface Place extends Installation {
  addresses: Addresses;
  /** Where alerts arrive. */
  channel: Channel;
  /** The site with its settings, and with these texts if they are wanted. */
  makeSite: (kind: 'empty' | 'with texts') => Promise<void>;
}

export async function startPlace(port: number): Promise<Place> {
  // For a browser, a customer's site and the chat are two sites, and it guards the storage of the chat. Another port is
  // not enough for that, but another host is.
  const addresses = { ...addressesFrom(port), site: `http://127.0.0.1:${port}` };
  const { chat, admin } = settings();
  const channel = await openChannel();
  const installation = await startInstallation({
    chat,
    admin: {
      ...admin,
      ORIGIN: addresses.panel,
      CHAT_ORIGIN: addresses.chat,
      ALERTS_FROM: 'alerts@example.com',
      ALERTS_WEBHOOK: channel.address,
    },
  });
  const started: LocalServer[] = [channel, installation];

  async function close(): Promise<void> {
    await Promise.all(started.map(async (server) => server.close()));
  }
  const others = [
    async () => startDemoSite(addresses),
    async () => passOn(addresses.chat, installation.port),
    async () => passOn(addresses.panel, installation.port),
  ];
  try {
    // One after the other, so that all of them are known when one cannot start.
    for (const start of others) {
      started.push(await start());
    }
  } catch (error) {
    await close();
    throw error;
  }

  return {
    ...installation,
    addresses,
    channel,
    async makeSite(kind) {
      const { id, settings: ofSite, texts }: Demo = await readDemo();
      const demo = {
        id,
        settings: { ...ofSite, origins: [addresses.site] },
        texts: kind === 'empty' ? [] : texts,
      };
      await publishDemo(await installation.newOwner('Installer'), demo);
    },
    close,
  };
}

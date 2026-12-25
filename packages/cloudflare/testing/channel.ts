// Takes alerts as Slack does.
import { once } from 'node:events';
import { createServer } from 'node:http';
import { z } from 'zod';

const Address = z.object({ port: z.number() });
const Alert = z.strictObject({ text: z.string() });

export interface Channel {
  /** Where to post an alert. */
  address: string;
  /** What each alert said. The path stands before it when it was not the right one. */
  messages: string[];
  /** What it answers next. When there is nothing left, all is well. */
  answers: number[];
  close: () => Promise<void>;
}

const PATH = '/hooks/secret';

export async function openChannel(answers: number[] = []): Promise<Channel> {
  const messages: string[] = [];
  const server = createServer((request, response) => {
    let body = '';
    request.setEncoding('utf8').on('data', (part: string) => {
      body += part;
    });
    request.on('end', () => {
      const { text } = Alert.parse(JSON.parse(body));
      messages.push(request.url === PATH ? text : `${request.url}: ${text}`);
      response.writeHead(answers.shift() ?? 200, { Location: '/other' }).end();
    });
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = Address.parse(server.address());
  return {
    address: `http://127.0.0.1:${port}${PATH}`,
    messages,
    answers,
    async close() {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
    },
  };
}

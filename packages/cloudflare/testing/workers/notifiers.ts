// Sends one alert each way, and says what came of it.
import type { SendEmail } from '@cloudflare/workers-types';
import { notifiersFrom } from '../../src/platform/notifiers.ts';
import type { AlertSettings } from '../../src/platform/settings.ts';

const MESSAGE = { subject: 'Test', text: 'Bună ziua!' };

/** `sending` is undefined when that way out is not set. */
async function resultOf(sending: Promise<void> | undefined): Promise<string> {
  if (sending === undefined) {
    return 'not set';
  }
  try {
    await sending;
    return 'sent';
  } catch (error) {
    return error instanceof Error ? error.name : 'unknown';
  }
}

export default {
  async fetch(_, env) {
    const { email, webhook } = notifiersFrom(env);
    return Response.json([
      await resultOf(email?.('ana@example.com', MESSAGE)),
      await resultOf(webhook?.(MESSAGE)),
      await resultOf(webhook?.(MESSAGE)),
    ]);
  },
} satisfies ExportedHandler<AlertSettings & { EMAIL: SendEmail }>;

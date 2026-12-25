// How alerts leave Cloudflare: by e-mail through its Email Service, and to an address such as the one of a Slack channel.
import type { SendEmail } from '@cloudflare/workers-types';
import { type Message, type Notifiers, originOf } from '@website-assistant/core';
import { z } from 'zod';
import { type AlertSettings, isSet, namedError } from './settings.ts';

const SENDER = 'Website assistant';
const TIMEOUT = 10_000;
/** What the Email Service throws. The code says more than the name. */
const WithCode = z.object({ code: z.string().min(1) });

export function notifiersFrom({
  EMAIL,
  ALERTS_FROM,
  ALERTS_WEBHOOK,
}: AlertSettings & { EMAIL: SendEmail }): Notifiers {
  return {
    email: isSet(ALERTS_FROM) ? byEmail(EMAIL, ALERTS_FROM) : null,
    webhook: isSet(ALERTS_WEBHOOK) ? toWebhook(ALERTS_WEBHOOK) : null,
  };
}

function byEmail(service: SendEmail, from: string): NonNullable<Notifiers['email']> {
  return async (to, { subject, text }) => {
    try {
      await service.send({ from: { email: from, name: SENDER }, to, subject, text });
    } catch (error) {
      const known = WithCode.safeParse(error);
      throw known.success ? namedError(known.data.code) : error;
    }
  };
}

/** Slack, Google Chat and Mattermost show what is in `text`, and refuse a message with much else. */
function toWebhook(address: string): NonNullable<Notifiers['webhook']> {
  return async ({ subject, text }: Message) => {
    // Only now, so that a wrong address stops these alerts and nothing else. The panel shows the error.
    if (originOf(address) === null) {
      throw namedError('wrong setting ALERTS_WEBHOOK');
    }
    const { ok, status, body } = await fetch(address, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `${subject}\n${text}` }),
      // The address is a secret, so nobody else gets the message.
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT),
    });
    // An answer that nobody reads keeps its connection, and a Worker has only six. The message went out anyway.
    await Promise.allSettled([body?.cancel()]);
    if (!ok) {
      throw namedError(`answer ${status}`);
    }
  };
}

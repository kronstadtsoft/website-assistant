import type { SendEmail } from '@cloudflare/workers-types';
import { describe, expect, it } from 'vitest';
import { notifiersFrom } from '../src/platform/notifiers.ts';
import { askWorker } from '../testing/alone.ts';
import { openChannel } from '../testing/channel.ts';

const FROM = 'alerts@example.com';
const send_email = [{ name: 'EMAIL' }];

/** An Email Service that refuses everything. */
function refusing(error: Error): SendEmail {
  return {
    send: async () => {
      throw error;
    },
  };
}

describe(notifiersFrom, () => {
  it('sends e-mails and posts to an address, from a real Worker', async () => {
    const { address, messages, close } = await openChannel([200, 404]);
    const vars = { ALERTS_FROM: FROM, ALERTS_WEBHOOK: address };
    const results = await askWorker('notifiers', { vars, send_email });
    await close();
    expect(results).toStrictEqual(['sent', 'sent', 'answer 404']);
    expect(messages).toStrictEqual(['Test\nBună ziua!', 'Test\nBună ziua!']);
  });

  it('tells nobody else, also when the address says so', async () => {
    const { address, messages, close } = await openChannel([307]);
    const EMAIL = refusing(new Error('not used'));
    const { webhook } = notifiersFrom({ EMAIL, ALERTS_WEBHOOK: address });
    await expect(webhook?.({ subject: '', text: '' })).rejects.toThrow('answer 307');
    await close();
    expect(messages).toHaveLength(1);
  });

  it('knows which ways are not set', () => {
    const EMAIL = refusing(new Error('not used'));
    const none = { email: null, webhook: null };
    expect(notifiersFrom({ EMAIL, ALERTS_FROM: '' })).toStrictEqual(none);
  });

  it('says why Cloudflare did not take an e-mail', async () => {
    const error = Object.assign(new Error('no'), { code: 'E_RECIPIENT_NOT_ALLOWED' });
    const { email } = notifiersFrom({ EMAIL: refusing(error), ALERTS_FROM: FROM });
    const sending = email?.('ana@example.com', { subject: '', text: '' });
    await expect(sending).rejects.toThrow('E_RECIPIENT_NOT_ALLOWED');
  });

  it.each(['http://hooks.example.com/a', 'hooks.example.com'])(
    'sends nothing to %s, and says why',
    async (ALERTS_WEBHOOK) => {
      const { webhook } = notifiersFrom({ EMAIL: refusing(new Error('not used')), ALERTS_WEBHOOK });
      const sending = webhook?.({ subject: '', text: '' });
      await expect(sending).rejects.toThrow('wrong setting ALERTS_WEBHOOK');
    },
  );
});

// What `pnpm dev` does once: it publishes the demo, and invites whoever sits at this computer.
import { randomUUID } from 'node:crypto';
import { invitationLink } from '@website-assistant/core';
import type { Sql } from '@website-assistant/database';
import { type Ask, join, openBrowser, tokenIn } from '@website-assistant/identity/testing/browser';
import { passkeyDevice } from '@website-assistant/identity/testing/passkey-device';
import { newOwnerLink } from '../scripts/add-owner.ts';
import { peopleIn } from '../scripts/people.ts';
import { publishDemo, readDemo, succeeded } from './demo.ts';

/** The accounts that publish the demo. They stay in the panel as the authors of its texts. */
const HELPER = '@demo.example';

/**
 * Gives the link for whoever sits at this computer, or null when somebody was invited before. That is the last step, so
 * a first start that was interrupted goes on with the next one. The passkey of the helper is gone by then, so there is
 * a new helper.
 */
export async function finishFirstStart(sql: Sql, ask: Ask, panel: string): Promise<string | null> {
  const members = await peopleIn(sql).list();
  if (members.some(({ email }) => !email.endsWith(HELPER))) {
    return null;
  }
  const helper = { name: 'Demo', email: `${randomUUID()}${HELPER}` };
  const link = await newOwnerLink(helper, panel, sql);
  const browser = openBrowser(ask, panel);
  await join(browser, tokenIn(link), passkeyDevice(panel));
  await publishDemo(browser, await readDemo());
  const you = { name: 'Owner', email: 'owner@example.com', role: 'owner' } as const;
  const invited = await succeeded(browser.panel.people.$post({ json: you }));
  const { token } = await invited.json();
  return invitationLink(panel, token);
}

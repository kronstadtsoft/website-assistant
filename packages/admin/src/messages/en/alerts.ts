import type { Messages } from '../messages.ts';

export const alerts: Messages['alerts'] = {
  test: 'Send a test alert',
  tested: 'The test alert is in the list; below you can see whether it was delivered.',
  mine: 'Send me alerts by email',
  started: 'You now get alerts by email.',
  stopped: 'You no longer get alerts by email.',
  nowhere:
    'For now, alerts only appear here. For email or a Slack channel, whoever runs the server has to fill in ALERTS_FROM or ALERTS_WEBHOOK.',

  late: 'Automatic tasks that are late',
  lateBody:
    'Whoever runs the server can check whether they are scheduled, and what the technical log says.',

  none: 'No alerts in the last three months.',
  what: 'What happened',
  when: 'When',
  nobody: 'It was sent to nobody.',
  webhook: 'Channel',
  states: {
    sent: (to) => `${to}: delivered`,
    waiting: (to, error) => (error === '' ? `${to}: sending` : `${to}: trying again (${error})`),
    failed: (to, error) => `${to}: not delivered (${error})`,
  },
};

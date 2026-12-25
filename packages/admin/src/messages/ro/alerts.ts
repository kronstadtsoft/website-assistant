import type { Delivered } from '@website-assistant/core';

export const alerts = {
  test: 'Trimite o alertă de probă',
  tested: 'Alerta de probă este în listă; mai jos vezi dacă a ajuns.',
  mine: 'Primesc alertele pe e-mail',
  started: 'De acum primești alertele pe e-mail.',
  stopped: 'Nu mai primești alertele pe e-mail.',
  nowhere:
    'Alertele apar deocamdată numai aici. Pentru e-mail sau pentru un canal de Slack, cel care administrează serverul trebuie să completeze ALERTS_FROM sau ALERTS_WEBHOOK.',

  late: 'Operațiuni automate întârziate',
  lateBody:
    'Cel care administrează serverul poate verifica dacă sunt programate și ce scrie în jurnalul tehnic.',

  none: 'Nicio alertă în ultimele trei luni.',
  what: 'Ce s-a întâmplat',
  when: 'Când',
  nobody: 'Nu a fost trimisă nimănui.',
  webhook: 'Canal',
  states: {
    sent: (to) => `${to}: a ajuns`,
    waiting: (to, error) =>
      error === '' ? `${to}: se trimite` : `${to}: se reîncearcă (${error})`,
    failed: (to, error) => `${to}: nu a ajuns (${error})`,
  } satisfies States as States,
};

type States = Record<Delivered['state'], (to: string, error: string) => string>;

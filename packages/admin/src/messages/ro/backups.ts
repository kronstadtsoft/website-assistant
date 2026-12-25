export const backups = {
  make: 'Creează o copie acum',
  asked: 'Copia a fost pornită. Va fi gata în câteva minute.',
  making: 'Se creează o copie. Va fi gata în câteva minute.',
  notMade: 'Copia nu a putut fi pornită. Încearcă din nou.',
  none: 'Nicio copie încă. Una se creează automat în fiecare noapte.',

  restore: 'Restaurează',
  restoreAsk: (when: string): string =>
    `Restaurezi copia din ${when}? Asistentul rămâne oprit până verifici setările și textele, iar colegii au nevoie de un link nou ca să intre.`,
  refused:
    'O copie se poate restaura numai într-o instalare goală, ca să nu șteargă date existente.',
  notRestored: 'Restaurarea nu a putut începe. Încearcă din nou.',
  started: 'Restaurarea a început.',
  restoring: (when: string): string => `Se restaurează copia din ${when}`,
  progress: (loaded: number, pieces: number): string =>
    `${loaded} din ${pieces} părți. Poți închide pagina, restaurarea continuă.`,
  giveUp: 'Oprește restaurarea',
  giveUpAsk:
    'Oprești restaurarea? Ce s-a restaurat până acum se șterge, iar instalarea rămâne goală.',
  gaveUp: 'Restaurarea a fost oprită.',
  notGivenUp: 'Restaurarea nu a putut fi oprită. Încearcă din nou.',
};

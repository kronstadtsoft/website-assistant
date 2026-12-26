import { roCount } from '@website-assistant/core/count';

export const general = {
  site: 'Site',
  menu: 'Meniu',
  toContent: 'Sari la conținut',
  overview: 'Acasă',
  texts: 'Texte',
  website: 'Site web',
  conversations: 'Conversații',
  people: 'Persoane',
  alerts: 'Alerte',
  history: 'Istoric',
  backups: 'Copii de siguranță',
  look: 'Aspect',
  settings: 'Setări',
  ai: 'Furnizori AI',
  loading: 'Se încarcă…',
  failed: 'Nu s-a putut încărca.',
  retry: 'Încearcă din nou',
  maybeOld: 'Ce vezi mai jos poate fi neactualizat.',
  offline: 'Nu ai conexiune la internet.',
  notDone: 'Nu a reușit. Încearcă din nou.',
  notKnown:
    'Serverul nu a răspuns la timp și nu se știe dacă schimbarea s-a făcut. Uită-te cum este acum, înainte să încerci din nou.',
  closeMessage: 'Închide mesajul',
  cancel: 'Renunță',
  close: 'Închide',
  more: 'Mai multe',
  copy: 'Copiază',
  copied: 'S-a copiat',
  notCopied: 'Nu s-a putut copia. Selectează textul și copiază-l.',
  tooLong: (tooMany: number): string =>
    `Este prea lung cu ${roCount(tooMany, 'un caracter', 'caractere')}.`,
  leave: 'Ai modificări nesalvate. Părăsești pagina?',
  leaveYes: 'Părăsește pagina',

  broken: 'Pagina nu s-a putut deschide',
  brokenBody:
    'Poate a apărut între timp o versiune nouă a panoului. Încarcă pagina din nou. Dacă nici atunci nu se deschide, anunță un administrator.',
  loadAgain: 'Încarcă din nou',

  empty: 'Primul asistent',
  emptyBody: 'Nu există încă niciun asistent. Un administrator îl poate crea.',
  orRestore: 'Sau restaurează o copie de siguranță',

  stopped: 'Asistentul este oprit',
  stoppedBody: 'Vizitatorii nu îl văd pe site. Verifică setările, apoi pornește-l.',
  stoppedAfterRestore:
    'După o restaurare rămâne oprit. Verifică setările de mai jos și ce ai cheltuit la furnizorul AI. Pentru fiecare zi de la copie încoace, limita zilnică se consideră cheltuită. Astăzi răspunde deci numai dacă mărești limitele.',
  name: 'Nume',
  addresses: 'Site-uri',
  contacts: 'Contacte',
  limits: 'Cheltuieli',
  limit: (day: string, month: string): string => `cel mult ${day} pe zi și ${month} pe lună`,
  none: 'niciunul',
  startWithThese: 'Pornește cu aceste setări',
  settingsUsed: 'Asistentul este pornit.',
};

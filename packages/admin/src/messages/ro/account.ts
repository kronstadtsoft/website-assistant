export const signIn = {
  title: 'Intră în panou',
  passkey: 'Intră cu o cheie de acces',
  passkeyHint: 'Cu amprenta, recunoașterea facială sau codul acestui dispozitiv.',
  enter: 'Intră',
  noAccess:
    'Nu mai poți intra? Cere un link nou unui coleg care este administrator sau proprietar.',
  noSupport:
    'Browserul acesta nu poate folosi chei de acces. Deschide panoul în Chrome, Safari, Edge sau Firefox, în versiunea cea mai nouă.',

  wrongPasskey: 'Cheia de acces nu mai este valabilă aici.',
  noPasskey: 'Nu s-a folosit nicio cheie de acces.',

  company: 'Fără acces la panou',
  companyAs: (email: string): string => `Ești conectat cu adresa ${email} din organizație.`,
  companyBody:
    'Adresa ta nu este pe lista celor care folosesc panoul. Cere un link unui coleg care este administrator sau proprietar.',
  companyOut: 'Folosește alt cont',
  companyAgain:
    'Sesiunea contului organizației a expirat. Intră din nou în fila care se deschide, apoi întoarce-te aici și continuă. Ce ai scris rămâne pe pagină.',
  companyDone: 'Am intrat, continuă',
  companyNotYet: 'Nu ești încă conectat la contul organizației. Intră mai întâi în cealaltă filă.',
};

export const welcome = {
  opening: 'Se deschide linkul…',
  badLink: 'Linkul nu mai este valabil',
  badLinkBody:
    'A expirat, a fost deja folosit sau există altul mai nou. Dacă nu poți intra, cere un link nou de la cine ți l-a trimis.',
  toSignIn: 'Intră în panou',
  hello: (name: string): string => `Bun venit, ${name}`,
  passkeyBody:
    'De acum intri cu amprenta, recunoașterea facială sau codul dispozitivului. Nu ai nicio parolă de ținut minte, iar cheia nu funcționează pe un site fals.',
  makePasskey: 'Creează cheia de acces',
  alreadyThere:
    'Dispozitivul acesta are deja o cheie de acces pentru contul tău. Deschide linkul pe celălalt dispozitiv.',
  noSupport:
    'Browserul acesta nu poate crea chei de acces. Copiază linkul din mesaj și deschide-l în Chrome, Safari, Edge sau Firefox.',
  atCompany: 'Bun venit',
  goOn: 'Continuă cu contul organizației',
};

export const account = {
  role: (role: string): string => `Rolul tău: ${role}`,
  language: 'Limba panoului',
  signOut: 'Ieși din cont',

  passkeys: 'Chei de acces',
  onlyOne:
    'Ai o singură cheie. Dacă pierzi dispozitivul, nu mai poți intra fără ajutorul unui coleg. Adaugă și telefonul sau alt calculator.',
  added: (when: string): string => `adăugată pe ${when}`,
  unnamed: 'Cheie fără nume',
  removePasskey: 'Șterge',
  removePasskeyAsk: (name: string): string => `Ștergi cheia „${name}”? Nu mai poți intra cu ea.`,
  inUse: 'folosită acum',
  removeInUseAsk: (name: string): string =>
    `Ștergi cheia „${name}”? Cu ea ai intrat acum, deci vei fi deconectat de aici. Ca să intri din nou, ai nevoie de altă cheie de-a ta.`,
  passkeyRemoved: 'Cheia de acces a fost ștearsă.',

  addDevice: 'Adaugă un dispozitiv',
  scanTitle: 'Deschide pe celălalt dispozitiv',
  scanBody: (until: string): string =>
    `Scanează codul cu telefonul sau deschide linkul în celălalt browser. Funcționează până la ${until}. Cine are linkul intră în contul tău, deci nu îl trimite nimănui.`,
  qrCode: 'Cod QR cu linkul pentru celălalt dispozitiv',
  deviceLink: 'Linkul pentru celălalt dispozitiv',
  copyLink: 'Copiază linkul',
  deviceAdded: 'Dispozitivul a fost adăugat.',

  again: 'Pentru schimbarea asta trebuie să intri din nou în cont. Vei reveni automat aici.',
  againYes: 'Intră din nou',
};

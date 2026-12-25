export const overview = {
  toDo: 'De făcut',
  nothingToDo: 'Asistentul are tot ce îi trebuie.',
  noSuchModel: (model: string): string =>
    `Asistentul nu poate răspunde: modelul „${model}” nu mai există. Alege altul.`,
  missing: {
    nothing:
      'Asistentul nu are din ce să răspundă. Poate citi singur site-ul, sau poți scrie texte.',
    'no texts': 'Asistentul nu are din ce să răspundă: nicio pagină și niciun text nu este public.',
    'website away': 'Site-ul nu mai poate fi citit, așa că asistentul poate rămâne în urmă.',
    'no contacts': 'Nu există niciun contact pentru vizitatorii care nu primesc un răspuns.',
    'no address': 'Asistentul nu apare pe niciun site: lipsește adresa.',
    'no questions': 'Nu a venit încă nicio întrebare. Verifică dacă ai pus codul pe site.',
  },
  write: 'Scrie un text',
  addWebsite: 'Adaugă site-ul',
  openWebsite: 'Vezi site-ul',
  openSettings: 'Deschide setările',
};

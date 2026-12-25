import type { Messages } from '../messages.ts';

export const overview: Messages['overview'] = {
  toDo: 'To do',
  nothingToDo: 'The assistant has everything it needs.',
  noSuchModel: (model) =>
    `The assistant cannot answer: the model “${model}” no longer exists. Choose another one.`,
  missing: {
    nothing:
      'The assistant has nothing to answer from. It can read the website by itself, or you can write texts.',
    'no texts': 'The assistant has nothing to answer from: no page and no text is live.',
    'website away': 'The website can no longer be read, so the assistant may fall behind.',
    'no contacts': 'There is no contact for visitors who get no answer.',
    'no address': 'The assistant appears on no site: the address is missing.',
    'no questions': 'No question has come yet. Check that the code is on the site.',
  },
  write: 'Write a text',
  addWebsite: 'Add the website',
  openWebsite: 'See the website',
  openSettings: 'Open the settings',
};

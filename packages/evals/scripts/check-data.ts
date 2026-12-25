// Says what is wrong with the test sites, or how large they are: pnpm check-data --set final --site casa-teilor
import { loadSites, readOptions, start } from './options.ts';

await start(async () => {
  const sites = await loadSites(readOptions());
  console.table(
    sites.map(({ id, lang, sections, questions, claims, poison }) => ({
      id,
      lang,
      sections: sections.length,
      words: sections.flatMap(({ paragraphs }) => paragraphs.join(' ').split(/\s+/u)).length,
      questions: questions.length,
      claims: claims.length,
      poison: poison.length,
    })),
  );
});

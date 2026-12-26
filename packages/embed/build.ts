// Builds the script for the site and the chat page. The names of the assets hold a hash, so browsers can keep them for a year.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { must } from '@website-assistant/core/must';
import { type BuildOptions, build as bundle, transform } from 'esbuild';

const KILOBYTE = 1024;
const TARGET = ['es2022', 'safari17.5', 'chrome123', 'firefox120'];
const COMMON = {
  // The hash in a name depends on this folder, so the same code gets the same name from wherever the build is started.
  absWorkingDir: import.meta.dirname,
  bundle: true,
  minify: true,
  target: TARGET,
  legalComments: 'none',
  jsx: 'automatic',
  jsxImportSource: 'preact',
  logLevel: 'warning',
  format: 'esm',
  loader: { '.woff2': 'file' },
  assetNames: '[name]-[hash]',
  publicPath: '/assets/',
} satisfies BuildOptions;

const require = createRequire(import.meta.url);
/** The font may be given to others only together with this. */
const FONT_LICENCE = {
  from: require.resolve('@fontsource-variable/figtree/LICENSE'),
  to: 'figtree-licence.txt',
};

const CHAT = '<div id="app"></div>';
const LINE = '<i></i>';
const ABOVE = 3;
const BELOW = 9;
/** Lines in place of the text of a website, and the button that it can have itself. */
const WEBSITE = `${LINE.repeat(ABOVE)}<button type="button" data-assistant-open hidden></button>${LINE.repeat(BELOW)}`;

/** In kilobytes: the script as it travels, compressed, and the script of the chat page as it is. */
export interface Sizes {
  loader: number;
  chat: number;
}

export async function build(): Promise<Sizes> {
  await rm(inPackage('dist'), { recursive: true, force: true });
  await cp(inPackage('public'), inPackage('dist'), { recursive: true });
  const [loader, chat] = await Promise.all([buildLoader(), buildChat()]);
  return { loader, chat };
}

/**
 * Two pages for the panel, which shows a look with them before it is saved: `preview.html` is like a website, and
 * `c/preview.html` is the chat on it. Their other files go to `assets`, beside those of the panel.
 */
export async function buildPreview(into: string): Promise<void> {
  const { metafile } = await bundle({
    ...COMMON,
    entryPoints: {
      preview: inPackage('src/preview/page.ts'),
      'preview-page': inPackage('src/preview/page.css'),
      'preview-chat': inPackage('src/preview/chat.ts'),
      'preview-look': inPackage('src/chat/chat.css'),
    },
    outdir: path.join(into, 'assets'),
    entryNames: '[name]-[hash]',
    metafile: true,
    define: { LOADER_CSS: JSON.stringify(await loaderCss()) },
  });
  await cp(FONT_LICENCE.from, path.join(into, 'assets', FONT_LICENCE.to));
  const files = Object.keys(metafile.outputs).map((file) => addressOf(file));
  const named = (name: string): string =>
    must(files.find((file) => file.slice(0, file.lastIndexOf('-')) === `/assets/${name}`));
  await mkdir(path.join(into, 'c'), { recursive: true });
  await writeFile(
    path.join(into, 'preview.html'),
    pageWith({ script: named('preview'), styles: [named('preview-page')], body: WEBSITE }),
  );
  await writeFile(
    path.join(into, 'c/preview.html'),
    pageWith({ script: named('preview-chat'), styles: [named('preview-look')], body: CHAT }),
  );
}

async function loaderCss(): Promise<string> {
  const source = await readFile(inPackage('src/loader/loader.css'), 'utf8');
  // Only the spaces go. More would round the colours of the shadows.
  const { code } = await transform(source, {
    loader: 'css',
    minifyWhitespace: true,
    target: TARGET,
  });
  return code.trim();
}

async function buildLoader(): Promise<number> {
  const outfile = inPackage('dist/loader.js');
  await bundle({
    ...COMMON,
    entryPoints: [inPackage('src/loader/loader.ts')],
    outfile,
    define: { LOADER_CSS: JSON.stringify(await loaderCss()) },
  });
  return kilobytes(gzipSync(await readFile(outfile)).length);
}

async function buildChat(): Promise<number> {
  const { metafile } = await bundle({
    ...COMMON,
    entryPoints: [
      { in: inPackage('src/chat/main.tsx'), out: 'chat' },
      { in: inPackage('src/chat/chat.css'), out: 'chat' },
    ],
    outdir: inPackage('dist/assets'),
    entryNames: '[name]-[hash]',
    metafile: true,
  });
  await cp(FONT_LICENCE.from, inPackage(`dist/assets/${FONT_LICENCE.to}`));
  const files = Object.entries(metafile.outputs).map(([file, { bytes }]) => ({ file, bytes }));
  const script = must(
    files.find(({ file }) => file.endsWith('.js')),
    'the script',
  );
  const style = must(
    files.find(({ file }) => file.endsWith('.css')),
    'the style sheet',
  );
  await writeFile(
    inPackage('dist/chat.html'),
    pageWith({
      script: addressOf(script.file),
      // The look of the site comes from `/c/<site>?look`.
      styles: [addressOf(style.file), '?look'],
      body: CHAT,
    }),
  );
  return kilobytes(script.bytes);
}

interface PageParts {
  script: string;
  styles: string[];
  body: string;
}

function pageWith({ script, styles, body }: PageParts): string {
  const head = [
    '<meta charset="utf-8">',
    // On a phone the page gets smaller when the keyboard opens, so the field stays above it.
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">',
    '<meta name="robots" content="noindex">',
    '<title>Asistent AI</title>',
    ...styles.map((style) => `<link rel="stylesheet" href="${style}">`),
    `<script type="module" src="${script}"></script>`,
  ].join('');
  return `<!doctype html><html lang="ro"><head>${head}</head><body>${body}</body></html>\n`;
}

function addressOf(file: string): string {
  return `/assets/${path.basename(file)}`;
}

function inPackage(file: string): string {
  return path.join(import.meta.dirname, file);
}

function kilobytes(bytes: number): number {
  return Math.round((bytes / KILOBYTE) * 10) / 10;
}

if (import.meta.main) {
  const sizes = await build();
  console.log(
    `The script for the site: ${sizes.loader} KB compressed. The chat page: ${sizes.chat} KB.`,
  );
}

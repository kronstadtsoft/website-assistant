// What a browser loads first: the script for the customer's site, and the chat page inside its iframe. The files of that
// page are the same for every site, so the platform serves them by itself.
import {
  type Chat,
  type LoaderConfig,
  localesOf,
  SCRIPT_MINUTES,
  type Site,
} from '@website-assistant/core';
import { Hono } from 'hono';

const FOUND = 200;
const NOT_FOUND = 404;
const NOT_HERE = 'This assistant does not exist or is switched off.';
/** The script carries the settings of the site, so a change must arrive within minutes. */
const SCRIPT_CACHE = `public, max-age=${SCRIPT_MINUTES * 60}`;

/** The built files, by their path. */
export type Files = (path: string) => Promise<Response>;

export function createPages({ chat, files }: { chat: Chat; files: Files }): Hono {
  const pages = new Hono();

  /** Every installation has it. Without it something is broken, and nobody may keep the empty answer. */
  async function needed(path: string): Promise<Response> {
    const file = await files(path);
    if (!file.ok) {
      throw new Error(`${path}: ${file.status}`);
    }
    return file;
  }

  pages.get('/embed/:file', async (context) => {
    const id = context.req.param('file').replace(/\.js$/u, '');
    const site = await chat.site(id);
    const headers = {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    };
    if (!site) {
      // Not kept, so that an assistant is there as soon as somebody turns it on.
      return context.body(`// ${NOT_HERE}`, NOT_FOUND, { ...headers, 'Cache-Control': 'no-store' });
    }
    const config = loaderConfig(site, new URL(context.req.url).origin);
    const loader = await needed('/loader.js');
    const code = await loader.text();
    const script = `(()=>{const CONFIG=${config};${code}})();`;
    return context.body(script, FOUND, { ...headers, 'Cache-Control': SCRIPT_CACHE });
  });

  pages.get('/c/:site', async (context) => {
    const site = await chat.site(context.req.param('site'));
    if (!site) {
      return context.text(NOT_HERE, NOT_FOUND);
    }
    const page = await needed('/chat.html');
    return context.newResponse(page.body, FOUND, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': contentPolicy(site),
      // Cloudflare can add a script to every page of a domain, such as the one of its Web Analytics.
      'Cache-Control': 'no-store, no-transform',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
  });

  return pages;
}

function loaderConfig({ id, settings }: Site, origin: string): string {
  const { name, locale, color, side } = settings;
  const locales = localesOf(settings);
  const config: LoaderConfig = { origin, id, name, locale, locales, color, side };
  return JSON.stringify(config).replaceAll('<', String.raw`\u003c`);
}

/** The browser itself refuses to show the chat inside a page that is not on the list. */
function contentPolicy({ settings: { origins } }: Site): string {
  const allowed = origins.length > 0 ? origins.join(' ') : "'none'";
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "connect-src 'self'",
    "img-src 'self' data:",
    "base-uri 'none'",
    "form-action 'none'",
    `frame-ancestors ${allowed}`,
  ].join('; ');
}

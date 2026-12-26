// A small website on this computer.
import { createServer } from 'node:http';
import type { Listed, PageRead, Visit } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { partsOf } from '@website-assistant/core/parts';
import { onTestFinished } from 'vitest';
import { createWebReader, type OpenPage } from '../src/index.ts';

interface Answer {
  status?: number;
  headers?: Record<string, string>;
  body?: string | Uint8Array;
}

export interface Website {
  origin: string;
  /** Which addresses were asked for, in order. */
  asked: string[];
  read: (path: string, isStart?: boolean) => Promise<PageRead>;
  listed: () => Promise<Listed>;
  allows: (path: string) => Promise<boolean>;
}

export const PLAIN = { 'content-type': 'text/plain' };
export const XML = { 'content-type': 'application/xml' };
const HTML = { 'content-type': 'text/html; charset=utf-8' };

/** A text is a page. `ORIGIN` in it stands for where the website is. What is not in the list is missing. */
export async function websiteOf(answers: Record<string, string | Answer>): Promise<Website> {
  const asked: string[] = [];
  let origin = '';
  const server = createServer((request, response) => {
    const path = must(request.url);
    asked.push(path);
    const answer = answers[path] ?? { status: 404 };
    const {
      status = 200,
      headers = HTML,
      body = '',
    } = typeof answer === 'string' ? { body: answer } : answer;
    response.writeHead(status, headers);
    response.end(typeof body === 'string' ? body.replaceAll('ORIGIN', origin) : body);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  onTestFinished(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
      server.closeAllConnections();
    });
  });
  const address = server.address();
  origin = `http://127.0.0.1:${typeof address === 'object' ? must(address).port : ''}`;
  const visit = createWebReader(fetch).visit();
  return {
    origin,
    asked,
    read: async (path, isStart = false) => visit.read(`${origin}${path}`, isStart),
    listed: async () => visit.listed(`${origin}/`),
    allows: async (path) => visit.allows(`${origin}${path}`),
  };
}

/** Websites with any address. Nobody really asks them. What is not in the list is missing. */
export function websitesOf(
  answers: Record<string, string | Answer>,
  openPage?: OpenPage,
): {
  visit: Visit;
  asked: string[];
} {
  const asked: string[] = [];
  const { visit } = createWebReader(async (input) => {
    const { url } = new Request(input);
    asked.push(url);
    const answer = answers[url] ?? { status: 404 };
    const {
      status = 200,
      headers = HTML,
      body = '',
    } = typeof answer === 'string' ? { body: answer } : answer;
    return new Response(typeof body === 'string' ? body : Uint8Array.from(body), {
      status,
      headers,
    });
  }, openPage);
  return { visit: visit(), asked };
}

/** What a search finds in a page: what stands above each part, and its paragraphs. */
export async function partsIn(html: string, isStart = false): Promise<string[]> {
  const { read } = await websiteOf({ '/page': html });
  const page = await read('/page', isStart);
  if (page.state !== 'read') {
    throw new Error(page.state);
  }
  return partsOf(page.body).map(({ headings, paragraphs }) => {
    const above = [page.title, ...headings].filter((words) => words !== '');
    return `${above.join(' > ')}: ${paragraphs.join(' / ')}`;
  });
}

/** The text of one page. */
export async function textOf(html: string, isStart = false): Promise<string> {
  const { read } = await websiteOf({ '/page': html });
  const page = await read('/page', isStart);
  return page.state === 'read' ? page.body : page.state;
}

// A visitor of a customer's site, and the chat that they open there.
import type { FrameLocator, Locator, Page } from '@playwright/test';
import { chatWords } from './words.ts';

const { chat: words, window } = chatWords;

export interface Chat {
  /** Everything inside the window. It is a page of its own, in an iframe. */
  inside: FrameLocator;
  /** The button on the customer's site. */
  button: Locator;
  question: Locator;
  /** The last question, with what stands under it. */
  last: Locator;
  open: () => Promise<void>;
  /** Waits until the chat is in its window, without a look inside. For Safari, such a look is a touch of the visitor. */
  arrived: () => Promise<void>;
  /** Comes back when the question has an answer, or when the chat says why there is none. */
  ask: (question: string) => Promise<void>;
  /** Presses something in the menu of the chat. */
  choose: (name: string) => Promise<void>;
}

export function chatOn(page: Page): Chat {
  const inside = page.frameLocator('iframe');
  const button = page.getByRole('button', { name: window.open });
  const question = inside.getByLabel(words.question);
  const turns = inside.getByRole('article');
  return {
    inside,
    button,
    question,
    last: turns.last(),
    async open() {
      await button.click();
      await question.waitFor();
    },
    async arrived() {
      await page.getByRole('dialog').waitFor();
      await page.getByRole('button', { name: window.close }).waitFor({ state: 'hidden' });
    },
    async ask(text) {
      const turn = turns.nth(await turns.count());
      await question.fill(text);
      await inside.getByRole('button', { name: words.send }).click();
      await turn.getByRole('heading', { name: text }).waitFor();
      // The button comes with the question, and it is there for as long as the visitor waits.
      await turn.getByRole('button', { name: words.cancel }).waitFor({ state: 'hidden' });
    },
    async choose(name) {
      await inside.getByRole('button', { name: words.menu }).click();
      await inside.getByRole('button', { name }).click();
    },
  };
}

import { describe, expect, it } from 'vitest';
import { Answer as drawAnswer } from '../src/chat/answer.tsx';
import { languageOf } from '../src/chat/language.ts';
import { SITE, TURN } from './browser.ts';
import { last, openChat } from './chat.ts';

const TEXT = 'Duminica este închis.\n\nDe sărbători:\n  - sună înainte;\n  - scrie-ne.';

describe(drawAnswer, () => {
  it('keeps the lines, the blank lines and the spaces of a text that is shown word for word', () => {
    const answer = { ...TURN, text: TEXT };
    const { conversation } = openChat([answer]);
    const state = conversation.state();
    const view = { site: SITE, language: languageOf(SITE, 'ro'), state, conversation };
    const drawn = drawAnswer({ view, turn: last(state.turns), answer });
    // This class is what keeps them on the screen.
    expect(drawn).toHaveProperty('props.children.0.props.class', 'answer');
    expect(drawn).toHaveProperty('props.children.0.props.children.1.props.children', TEXT);
  });
});

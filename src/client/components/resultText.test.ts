import { describe, expect, it } from 'vitest';
import { resultText } from './resultText.ts';

const names = ['Ada', 'Bo', 'Cy'];

describe('Telling how a game ended', () => {
  it('names a single winner and why', () => {
    expect(resultText({ reason: 'roundLimit', winners: [1] }, names, 0)).toEqual({
      headline: 'Bo wins',
      why: 'Ahead at the Round limit.',
    });
    expect(resultText({ reason: 'suddenDeath', winners: [0] }, names, 3).why).toBe(
      'Led alone after Sudden Death Round 3.',
    );
    expect(resultText({ reason: 'lastPlayer', winners: [2] }, names, 0).why).toBe(
      'One Player was left, and the scores decided it.',
    );
  });

  it("gives the Mode's own reason when the Mode decided it", () => {
    const why = 'Started a turn alone on the Hill.';
    expect(resultText({ reason: 'mode', winners: [1], why }, names, 2)).toEqual({
      headline: 'Bo wins',
      why,
    });
  });

  it('names everyone who shares a win', () => {
    expect(resultText({ reason: 'suddenDeath', winners: [0, 1, 2] }, names, 5)).toEqual({
      headline: 'Ada, Bo, and Cy share the win',
      why: 'Still level after 5 Sudden Death Rounds.',
    });
    expect(resultText({ reason: 'lastPlayer', winners: [0, 2] }, names, 0).headline).toBe(
      'Ada and Cy share the win',
    );
  });

  it('a Stalemate is a draw, and says who was stuck', () => {
    expect(resultText({ reason: 'stalemate', winners: [], stuck: 1 }, names, 0)).toEqual({
      headline: 'Stalemate: a draw',
      why: 'Bo had pieces but no legal move. Nobody wins.',
    });
  });
});

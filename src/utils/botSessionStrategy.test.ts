import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  pickFallbackBotMoveUci,
  selectSessionMoveUci,
  type BotSessionState,
} from './botSessionStrategy';

describe('botSessionStrategy', () => {
  it('follows London System moves across moves for White when safe', () => {
    const session: BotSessionState = {
      active: true,
      openingName: 'London System',
      preferredMoves: ['d4', 'Bf4', 'e3', 'Nf3', 'c3', 'Nbd2', 'Bd3', 'O-O'],
      directives: ['Play the London System'],
    };

    const startFen = new Chess().fen();
    expect(selectSessionMoveUci(startFen, [], 'w', session)).toBe('d2d4');

    // After 1. d4 Nf6 (sideline vs 1... d5), Bf4 is still selected cleanly!
    const after1Nf6 = 'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 1 2';
    const history = [
      { color: 'w' as const, san: 'd4' },
      { color: 'b' as const, san: 'Nf6' },
    ];
    expect(selectSessionMoveUci(after1Nf6, history, 'w', session)).toBe('c1f4');
  });

  it('rejects setup move if Stockfish analysis shows it blunders', () => {
    const session: BotSessionState = {
      active: true,
      openingName: 'London System',
      preferredMoves: ['d4', 'Bf4'],
      directives: ['Play London System'],
    };

    // Suppose Bf4 is not in top MultiPV lines after a weird Black gambit
    const fakeFen = 'rnbqkbnr/pppp1ppp/8/4p3/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2';
    const analysis = [
      {
        multipv: 1,
        score: { type: 'cp' as const, value: 180 },
        winPercentWhite: 68,
        evalDisplay: '+1.8',
        pvUci: ['d4e5'],
        pvSan: ['dxe5'],
      },
    ];
    const history = [
      { color: 'w' as const, san: 'd4' },
      { color: 'b' as const, san: 'e5' },
    ];

    expect(selectSessionMoveUci(fakeFen, history, 'w', session, analysis)).toBeNull();
  });

  it('provides an immediate legal fallback first move for White when playing as Black', () => {
    const startFen = new Chess().fen();
    const move = pickFallbackBotMoveUci(startFen, [], 'w');
    expect(move).toMatch(/^[a-h][1-8][a-h][1-8]$/);
  });
});

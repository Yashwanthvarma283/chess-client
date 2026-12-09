import { describe, expect, it } from 'vitest';
import {
  CONTROL_GREEN,
  CONTROL_RED,
  computeControlLinesFromFen,
  computeControlLinesFromPieces,
  flipFenTurn,
  getOpponentLegalMovesSan,
} from './controlLines';

describe('controlLines', () => {
  it('traces sliding queen control rays stopping at blockers with green for user and red for opponent', () => {
    const pieces = {
      e1: 'wK',
      e8: 'bK',
      d4: 'bQ',
      f2: 'wP',
      f3: 'wN',
    };

    const arrows = computeControlLinesFromPieces(pieces, 'w');
    // Black Queen on d4 shoots red lines, including stopping at f2 pawn (not passing through to g1)
    expect(arrows).toContainEqual({ from: 'd4', to: 'f2', color: CONTROL_RED });
    expect(arrows).not.toContainEqual({ from: 'd4', to: 'g1', color: CONTROL_RED });

    // White Knight on f3 controls d4 with green
    expect(arrows).toContainEqual({ from: 'f3', to: 'd4', color: CONTROL_GREEN });
  });

  it('colors lines from the user perspective when playing as black', () => {
    const pieces = {
      e1: 'wK',
      e8: 'bK',
      d4: 'bQ',
      f3: 'wN',
    };

    const arrows = computeControlLinesFromPieces(pieces, 'b');
    expect(arrows).toContainEqual({ from: 'd4', to: 'g1', color: CONTROL_GREEN });
    expect(arrows).toContainEqual({ from: 'f3', to: 'd4', color: CONTROL_RED });
  });

  it('computes focused control lines around a target square (e.g. after Qd4)', () => {
    const fen = 'rnb1kbnr/ppp1pppp/8/8/3q4/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 4';
    const arrows = computeControlLinesFromFen(fen, 'w', { focusSquares: ['d4'] });

    // Black Queen on d4 radiates red control rays
    expect(arrows).toContainEqual({ from: 'd4', to: 'f2', color: CONTROL_RED });
    expect(arrows).toContainEqual({ from: 'd4', to: 'a4', color: CONTROL_RED });
    // White Knight on f3 attacks d4 in green
    expect(arrows).toContainEqual({ from: 'f3', to: 'd4', color: CONTROL_GREEN });
  });

  it('flips turn and lists hypothetical opponent moves when valid', () => {
    // After 1. e4 d5 2. exd5 Qxd5 (White to move, Black Queen on d5)
    const fen = 'rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3';
    const flipped = flipFenTurn(fen, 'b');
    expect(flipped).not.toBeNull();
    const oppMoves = getOpponentLegalMovesSan(fen);
    expect(oppMoves).toContain('Qd4');
  });
});

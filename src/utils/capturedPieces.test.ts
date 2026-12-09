import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  computeLostPiecesFromFen,
  computeLostPiecesFromPieces,
} from './capturedPieces';

describe('capturedPieces', () => {
  it('returns no lost pieces and 0 material diff in starting position', () => {
    const summary = computeLostPiecesFromFen(new Chess().fen());
    expect(summary.whiteLost).toEqual([]);
    expect(summary.blackLost).toEqual([]);
    expect(summary.materialDiff).toBe(0);
  });

  it('tracks captured pieces in high-to-low order and computes material advantage', () => {
    const c = new Chess();
    c.move('e4');
    c.move('d5');
    c.move('exd5'); // Black loses pawn
    c.move('Qxd5'); // White loses pawn
    c.move('Nc3');
    c.move('Qa5');
    c.move('b4');
    c.move('Qxb4'); // White loses pawn (now White lost 2p, Black lost 1p => diff -1)

    const s1 = computeLostPiecesFromFen(c.fen());
    expect(s1.whiteLost).toEqual(['p', 'p']);
    expect(s1.blackLost).toEqual(['p']);
    expect(s1.materialDiff).toBe(-1);

    // Custom pieces map where Black lost Queen & Rook (materialDiff +14)
    const s2 = computeLostPiecesFromPieces({
      e1: 'wK',
      d1: 'wQ',
      a1: 'wR',
      h1: 'wR',
      c1: 'wB',
      f1: 'wB',
      b1: 'wN',
      g1: 'wN',
      a2: 'wP', b2: 'wP', c2: 'wP', d2: 'wP', e2: 'wP', f2: 'wP', g2: 'wP', h2: 'wP',
      e8: 'bK',
      h8: 'bR',
      c8: 'bB',
      f8: 'bB',
      b8: 'bN',
      g8: 'bN',
      a7: 'bP', b7: 'bP', c7: 'bP', d7: 'bP', e7: 'bP', f7: 'bP', g7: 'bP', h7: 'bP',
    });
    expect(s2.blackLost).toEqual(['q', 'r']);
    expect(s2.whiteLost).toEqual([]);
    expect(s2.materialDiff).toBe(14);
  });
});

import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { OPENING_LESSONS, lookupLessonProgress, recognizeOpeningByFen } from './openings';
import type { OpeningMoveNode } from '../types/chess';

function validateTree(nodes: OpeningMoveNode[], chess: Chess, lessonId: string) {
  for (const node of nodes) {
    const clone = new Chess(chess.fen());
    const move = clone.move(node.san);
    expect(move, `Invalid SAN "${node.san}" in ${lessonId}`).toBeTruthy();
    if (node.children) {
      validateTree(node.children, clone, lessonId);
    }
  }
}

describe('OPENING_LESSONS', () => {
  it('contains only legal chess moves across all opening and gambit trees', () => {
    for (const lesson of OPENING_LESSONS) {
      validateTree(lesson.tree, new Chess(), lesson.id);
    }
  });

  it('recognizes Stafford Gambit by FEN and tracks book progress', () => {
    const stafford = OPENING_LESSONS.find((l) => l.id === 'stafford-gambit')!;
    const c = new Chess();
    const moves = ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'Nc6'];
    for (const m of moves) c.move(m);

    const recognized = recognizeOpeningByFen(c.fen());
    expect(recognized?.name).toContain('Stafford');

    const progress = lookupLessonProgress(stafford, moves);
    expect(progress.isOnBook).toBe(true);
    expect(progress.nextBookMoves.map((n) => n.san)).toContain('Nxc6');
  });
});

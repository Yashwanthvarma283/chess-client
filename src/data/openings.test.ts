import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { OPENING_LESSONS, lookupLessonProgress, recognizeOpeningByFen } from './openings';
import { getAllCurricula } from './openingCurriculum';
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
    expect(OPENING_LESSONS.length).toBeGreaterThanOrEqual(30);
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

  it('builds 4 valid levels and legal interactive quizzes for every opening and gambit', () => {
    const curricula = getAllCurricula();
    expect(curricula.length).toBe(OPENING_LESSONS.length);

    for (const curr of curricula) {
      expect(curr.levels).toHaveLength(4);
      for (const lvl of curr.levels) {
        expect(lvl.steps.length, `${curr.lessonId} L${lvl.level} should have steps`).toBeGreaterThan(0);
        expect(lvl.quiz.length, `${curr.lessonId} L${lvl.level} should have quiz questions`).toBeGreaterThan(0);

        const c = new Chess();
        for (const step of lvl.steps) {
          expect(c.fen()).toBe(step.fenBefore);
          const moved = c.move(step.san);
          expect(moved, `Illegal step ${step.san} in ${curr.lessonId} L${lvl.level}`).toBeTruthy();
          expect(c.fen()).toBe(step.fenAfter);
        }

        for (const q of lvl.quiz) {
          const qc = new Chess(q.fen);
          if (q.kind === 'play-move') {
            const moved = qc.move(q.expectedSan);
            expect(moved, `Illegal quiz move ${q.expectedSan} in ${q.id}`).toBeTruthy();
          } else {
            expect(q.options.length).toBeGreaterThanOrEqual(2);
            expect(q.correctIndex).toBeGreaterThanOrEqual(0);
            expect(q.correctIndex).toBeLessThan(q.options.length);
          }
        }
      }
    }
  });
});

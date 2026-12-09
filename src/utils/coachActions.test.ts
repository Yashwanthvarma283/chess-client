import { describe, expect, it } from 'vitest';
import { createActionStreamParser } from './coachActions';
import type { BoardAction } from '../types/chess';

describe('createActionStreamParser', () => {
  it('strips [[ACTION:...]] blocks across split chunks and emits parsed actions', () => {
    let visible = '';
    const actions: BoardAction[] = [];

    const parser = createActionStreamParser(
      (t) => {
        visible += t;
      },
      (a) => actions.push(a),
    );

    parser.push('Playing d4 now. [[ACT');
    parser.push('ION:{"type":"PLAY_MOVE","move":"d4"}]]\nStrong center control!');
    parser.flush();

    expect(visible.trim()).toBe('Playing d4 now. Strong center control!');
    expect(actions).toEqual([{ type: 'PLAY_MOVE', move: 'd4' }]);
  });

  it('handles multiple sequential actions', () => {
    let visible = '';
    const actions: BoardAction[] = [];
    const parser = createActionStreamParser(
      (t) => {
        visible += t;
      },
      (a) => actions.push(a),
    );

    parser.push('[[ACTION:{"type":"CLEAR_BOARD"}]][[ACTION:{"type":"SET_PIECE","square":"d4","piece":"wQ"}]]Placed Queen.');
    parser.flush();

    expect(visible).toBe('Placed Queen.');
    expect(actions).toEqual([
      { type: 'CLEAR_BOARD' },
      { type: 'SET_PIECE', square: 'd4', piece: 'wQ' },
    ]);
  });
});

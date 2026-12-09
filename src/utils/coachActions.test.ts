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

  it('parses hypothetical side moves, SHOW_CONTROL_LINES, and DRAW_LINES', () => {
    let visible = '';
    const actions: BoardAction[] = [];
    const parser = createActionStreamParser(
      (t) => {
        visible += t;
      },
      (a) => actions.push(a),
    );

    parser.push(
      '[[ACTION:{"type":"PLAY_MOVE","move":"Qd4","side":"b"}]]' +
        '[[ACTION:{"type":"SHOW_CONTROL_LINES","focusSquares":["d4"]}]]' +
        '[[ACTION:{"type":"DRAW_LINES","green":[{"from":"f3","to":"d4"}],"red":[{"from":"d4","to":"f2"}]}]]' +
        'If Black plays Qd4, red shows threats and green shows defenders.',
    );
    parser.flush();

    expect(visible).toBe('If Black plays Qd4, red shows threats and green shows defenders.');
    expect(actions).toEqual([
      { type: 'PLAY_MOVE', move: 'Qd4', side: 'b' },
      { type: 'SHOW_CONTROL_LINES', focusSquares: ['d4'] },
      {
        type: 'DRAW_LINES',
        green: [{ from: 'f3', to: 'd4' }],
        red: [{ from: 'd4', to: 'f2' }],
      },
    ]);
  });

  it('parses SET_SESSION_STRATEGY and SET_BOT_COLOR actions', () => {
    let visible = '';
    const actions: BoardAction[] = [];
    const parser = createActionStreamParser(
      (t) => {
        visible += t;
      },
      (a) => actions.push(a),
    );

    parser.push(
      '[[ACTION:{"type":"SET_SESSION_STRATEGY","openingName":"London System","preferredMoves":["d4","Bf4","e3"],"directive":"Play the London System","botColor":"w"}]]' +
        '[[ACTION:{"type":"SET_BOT_COLOR","color":"w"}]]Got it, playing the London System as White!',
    );
    parser.flush();

    expect(visible).toBe('Got it, playing the London System as White!');
    expect(actions).toEqual([
      {
        type: 'SET_SESSION_STRATEGY',
        openingName: 'London System',
        preferredMoves: ['d4', 'Bf4', 'e3'],
        directive: 'Play the London System',
        botColor: 'w',
      },
      { type: 'SET_BOT_COLOR', color: 'w' },
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import { buildRouteUrl, parseLocation } from './router';

describe('router', () => {
  it('parses all unique page paths correctly', () => {
    expect(parseLocation('/openings')).toEqual({ route: 'openings-list' });
    expect(parseLocation('/gambits')).toEqual({ route: 'gambits-list' });
    expect(parseLocation('/repertoire')).toEqual({ route: 'repertoire' });
    expect(parseLocation('/chesscom-games')).toEqual({ route: 'chesscom-games' });
    expect(parseLocation('/play-vs-bot')).toEqual({ route: 'vs-bot' });
    expect(parseLocation('/board-editor')).toEqual({ route: 'board-editor' });
    expect(parseLocation('/play-with-friends')).toEqual({
      route: 'friends',
      roomCode: undefined,
    });
    expect(parseLocation('/settings')).toEqual({ route: 'settings' });
    expect(parseLocation('/study/queens-gambit')).toEqual({
      route: 'study-board',
      lessonId: 'queens-gambit',
    });
  });

  it('handles room invite query params and auth deep links', () => {
    expect(parseLocation('/', '?room=AB12CD')).toEqual({
      route: 'friends',
      roomCode: 'AB12CD',
    });
    expect(parseLocation('/play-with-friends', '?room=XYZ99')).toEqual({
      route: 'friends',
      roomCode: 'XYZ99',
    });
    expect(parseLocation('/login')).toEqual({
      route: 'openings-list',
      authModal: 'login',
    });
    expect(parseLocation('/signup')).toEqual({
      route: 'openings-list',
      authModal: 'signup',
    });
  });

  it('builds canonical URLs for routes, lessons, and room invites', () => {
    expect(buildRouteUrl('openings-list')).toBe('/openings');
    expect(buildRouteUrl('gambits-list')).toBe('/gambits');
    expect(buildRouteUrl('chesscom-games')).toBe('/chesscom-games');
    expect(buildRouteUrl('settings')).toBe('/settings');
    expect(buildRouteUrl('study-board', { lessonId: 'italian-game' })).toBe(
      '/study/italian-game',
    );
    expect(buildRouteUrl('friends', { roomCode: 'ROOM42' })).toBe(
      '/play-with-friends?room=ROOM42',
    );
  });
});

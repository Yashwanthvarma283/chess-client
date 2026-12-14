export type PageRoute =
  | 'openings-list'
  | 'gambits-list'
  | 'study-board'
  | 'repertoire'
  | 'chesscom-games'
  | 'vs-bot'
  | 'board-editor'
  | 'friends'
  | 'settings';

export interface ParsedLocation {
  route: PageRoute;
  lessonId?: string;
  roomCode?: string;
  authModal?: 'login' | 'signup';
}

export const ROUTE_PATHS: Record<PageRoute, string> = {
  'openings-list': '/openings',
  'gambits-list': '/gambits',
  'study-board': '/study',
  repertoire: '/repertoire',
  'chesscom-games': '/chesscom-games',
  'vs-bot': '/play-vs-bot',
  'board-editor': '/board-editor',
  friends: '/play-with-friends',
  settings: '/settings',
};

export function parseLocation(pathname: string, search = ''): ParsedLocation {
  const params = new URLSearchParams(search);
  const roomParam = params.get('room')?.trim() || undefined;
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const lower = cleanPath.toLowerCase();

  if (roomParam && (lower === '/' || lower === '/friends' || lower === '/play-with-friends')) {
    return { route: 'friends', roomCode: roomParam };
  }

  if (lower === '/login') {
    return { route: 'openings-list', authModal: 'login' };
  }
  if (lower === '/signup') {
    return { route: 'openings-list', authModal: 'signup' };
  }
  if (lower === '/' || lower === '/openings') {
    return { route: 'openings-list' };
  }
  if (lower === '/gambits') {
    return { route: 'gambits-list' };
  }
  if (lower === '/repertoire') {
    return { route: 'repertoire' };
  }
  if (lower === '/chesscom-games' || lower === '/chesscom') {
    return { route: 'chesscom-games' };
  }
  if (lower === '/play-vs-bot' || lower === '/vs-bot') {
    return { route: 'vs-bot' };
  }
  if (lower === '/board-editor') {
    return { route: 'board-editor' };
  }
  if (lower === '/play-with-friends' || lower === '/friends') {
    return { route: 'friends', roomCode: roomParam };
  }
  if (lower === '/settings') {
    return { route: 'settings' };
  }
  if (lower === '/study' || lower === '/analysis') {
    return { route: 'study-board' };
  }
  if (lower.startsWith('/study/')) {
    const seg = cleanPath.slice('/study/'.length).split('/')[0];
    return {
      route: 'study-board',
      lessonId: seg ? decodeURIComponent(seg) : undefined,
    };
  }

  return { route: 'openings-list' };
}

export function buildRouteUrl(
  route: PageRoute,
  opts?: { lessonId?: string; roomCode?: string },
): string {
  if (route === 'study-board' && opts?.lessonId) {
    return `/study/${encodeURIComponent(opts.lessonId)}`;
  }
  if (route === 'friends' && opts?.roomCode) {
    return `${ROUTE_PATHS.friends}?room=${encodeURIComponent(opts.roomCode)}`;
  }
  return ROUTE_PATHS[route];
}

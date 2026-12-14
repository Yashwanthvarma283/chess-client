import { createActionStreamParser } from '../utils/coachActions';
import type {
  AuthUser,
  BoardAction,
  ChessComProfile,
  GameReviewResult,
  ImportedChessComGame,
  MoveEvalResult,
  PositionAnalysis,
  SavedGameReviewSummary,
} from '../types/chess';

export interface CoachContextPayload {
  mode: 'learn' | 'practice' | 'sandbox' | 'review' | 'multiplayer';
  fen: string;
  turn: 'w' | 'b';
  userColor?: 'w' | 'b';
  moveHistorySan: string[];
  legalMovesSan?: string[];
  opponentLegalMovesSan?: string[];
  isEditor?: boolean;
  session?: {
    active: boolean;
    openingName?: string;
    styleRule?: string;
    directives: string[];
    botColor?: 'w' | 'b';
  };
  opening?: {
    eco: string;
    name: string;
    category?: string;
    description?: string;
    stepNote?: string;
    isOnBook?: boolean;
  };
  lastMove?: {
    san: string;
    classification?: string;
    evalBefore?: string;
    evalAfter?: string;
    winPercentLoss?: number;
    bestMoveSan?: string;
  };
  engineLines?: Array<{
    multipv: number;
    evalDisplay: string;
    pvSan: string[];
  }>;
  gameReview?: {
    whitePlayer?: string;
    blackPlayer?: string;
    result?: string;
    openingName?: string;
    whiteAccuracy: number;
    blackAccuracy: number;
    projectedRating?: {
      white: number;
      black: number;
    };
    phases?: {
      opening?: { present: boolean; whiteAccuracy?: number; blackAccuracy?: number; whiteGrade?: string; blackGrade?: string };
      middlegame?: { present: boolean; whiteAccuracy?: number; blackAccuracy?: number; whiteGrade?: string; blackGrade?: string };
      endgame?: { present: boolean; whiteAccuracy?: number; blackAccuracy?: number; whiteGrade?: string; blackGrade?: string };
    };
    summary: {
      white: Record<string, number>;
      black: Record<string, number>;
    };
    keyMoments: Array<{
      ply: number;
      moveNumber: number;
      color: 'w' | 'b';
      moveSan: string;
      classification: string;
      evalBefore: string;
      evalAfter: string;
      bestMoveSan: string;
      winPercentLoss: number;
    }>;
  };
}

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const AUTH_TOKEN_KEY = 'chess_studio_auth_token';

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredAuthToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export async function fetchAuthConfig(): Promise<{
  googleClientId: string;
  googleOAuthCodeFlowEnabled: boolean;
}> {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  try {
    const res = await fetch(`${API_BASE}/api/auth/config`);
    if (!res.ok) return { googleClientId: envId, googleOAuthCodeFlowEnabled: false };
    const data = (await res.json()) as {
      googleClientId?: string;
      googleOAuthCodeFlowEnabled?: boolean;
    };
    return {
      googleClientId: envId || data.googleClientId || '',
      googleOAuthCodeFlowEnabled: Boolean(data.googleOAuthCodeFlowEnabled),
    };
  } catch {
    return { googleClientId: envId, googleOAuthCodeFlowEnabled: false };
  }
}

export async function fetchGoogleOAuthUrl(params: {
  redirectUri: string;
  state: string;
}): Promise<{ url: string }> {
  const qs = new URLSearchParams({
    redirectUri: params.redirectUri,
    state: params.state,
  });
  const res = await fetch(`${API_BASE}/api/auth/google/url?${qs.toString()}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to prepare Google OAuth');
  return data;
}

export async function exchangeGoogleCode(params: {
  code: string;
  redirectUri: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/api/auth/google/code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Google OAuth code exchange failed');
  return data;
}

export async function signupEmail(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Sign up failed');
  return data;
}

export async function loginEmail(params: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Login failed');
  return data;
}

export async function loginGoogle(params: {
  credential?: string;
  accessToken?: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Google sign-in failed');
  return data;
}

export async function logoutSession(): Promise<void> {
  await fetch(`${API_BASE}/api/auth/logout`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
  }).catch(() => {});
  setStoredAuthToken(null);
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const token = getStoredAuthToken();
  if (!token) return null;
  const res = await fetch(`${API_BASE}/api/auth/me`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  if (res.status === 401) {
    setStoredAuthToken(null);
    return null;
  }
  if (!res.ok) throw new Error('Failed to load session');
  const data = (await res.json()) as { user: AuthUser };
  return data.user;
}

export async function saveUserSettings(settings: Record<string, unknown>): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/api/auth/settings`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ settings }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save settings');
  return data.user;
}

export async function connectChessCom(username: string): Promise<{
  profile: ChessComProfile;
  user: AuthUser;
}> {
  const res = await fetch(`${API_BASE}/api/chesscom/connect`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ username }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to connect Chess.com account');
  return data;
}

export async function disconnectChessCom(): Promise<{ user: AuthUser }> {
  const res = await fetch(`${API_BASE}/api/chesscom/connect`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to disconnect Chess.com');
  return data;
}

export async function fetchChessComGames(): Promise<{
  profile: ChessComProfile | null;
  games: ImportedChessComGame[];
  archives: string[];
}> {
  const res = await fetch(`${API_BASE}/api/chesscom/games`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load imported games');
  return data;
}

export async function importChessComGames(opts?: {
  archiveUrl?: string;
  limit?: number;
}): Promise<{
  profile: ChessComProfile;
  user: AuthUser;
  games: ImportedChessComGame[];
  archives: string[];
  importedCount: number;
}> {
  const res = await fetch(`${API_BASE}/api/chesscom/import`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(opts ?? {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to import Chess.com games');
  return data;
}

export async function saveChessComGameReview(
  gameId: string,
  summary: SavedGameReviewSummary,
): Promise<ImportedChessComGame> {
  const res = await fetch(`${API_BASE}/api/chesscom/games/${encodeURIComponent(gameId)}/save-review`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(summary),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save game review');
  return data.game;
}

export async function fetchHealth(): Promise<{
  ok: boolean;
  stockfish: { ready: boolean; binaryPath: string };
  ai: { configured: boolean; primaryModel: string };
}> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function analyzePosition(
  fen: string,
  opts?: { depth?: number; multiPV?: number },
): Promise<PositionAnalysis> {
  const res = await fetch(`${API_BASE}/api/engine/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, ...opts }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Position analysis failed');
  return data;
}

export async function evaluateMove(
  fenBefore: string,
  move: string,
  opts?: { depth?: number; isBook?: boolean },
): Promise<{ evaluation: MoveEvalResult; fenAfter: string }> {
  const res = await fetch(`${API_BASE}/api/engine/evaluate-move`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fenBefore, move, ...opts }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Move evaluation failed');
  return data;
}

export async function getEngineMove(
  fen: string,
  opts?: { skillLevel?: number; movetimeMs?: number; depth?: number },
): Promise<{ moveUci: string; moveSan: string; fenAfter: string }> {
  const res = await fetch(`${API_BASE}/api/engine/best-move`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, ...opts }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Engine move failed');
  return data;
}

export async function reviewGame(
  moves: string[],
  depth = 13,
  opts?: {
    whiteRating?: number;
    blackRating?: number;
    result?: '1-0' | '0-1' | '1/2-1/2';
  },
): Promise<GameReviewResult> {
  const res = await fetch(`${API_BASE}/api/engine/review-game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ moves, depth, ...opts }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Game review failed');
  return data;
}

export async function streamCoachChat(params: {
  context: CoachContextPayload;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  isAutoMoveFeedback?: boolean;
  signal?: AbortSignal;
  onToken: (token: string) => void;
  onAction?: (action: BoardAction) => void;
  onMeta?: (meta: { model: string }) => void;
  onDone?: (meta: { model: string }) => void;
}): Promise<void> {
  const payload = JSON.stringify({
    context: params.context,
    messages: params.messages,
    isAutoMoveFeedback: Boolean(params.isAutoMoveFeedback),
  });

  // Prefer same-origin Vercel Edge Function (/api/coach/chat) for fastest latency;
  // fall back to Railway API_BASE if same-origin returns 404/405/500 (e.g. key only on Railway).
  let res = await fetch('/api/coach/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    signal: params.signal,
  });

  if (!res.ok && API_BASE && [404, 405, 500].includes(res.status)) {
    res = await fetch(`${API_BASE}/api/coach/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      signal: params.signal,
    });
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'AI Coach request failed' }));
    throw new Error(err.error || 'AI Coach request failed');
  }

  if (!res.body) throw new Error('No response stream');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const actionParser = createActionStreamParser(
    (visibleText) => params.onToken(visibleText),
    (action) => params.onAction?.(action),
  );

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const block of events) {
      let eventName = 'message';
      let dataStr = '';
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      const payload = JSON.parse(dataStr);

      if (eventName === 'meta') params.onMeta?.(payload);
      else if (eventName === 'token') actionParser.push(payload.text ?? '');
      else if (eventName === 'done') {
        actionParser.flush();
        params.onDone?.(payload);
      } else if (eventName === 'error') throw new Error(payload.error || 'Coach error');
    }
  }
  actionParser.flush();
}

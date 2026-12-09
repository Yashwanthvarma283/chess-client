import { createActionStreamParser } from '../utils/coachActions';
import type {
  BoardAction,
  GameReviewResult,
  MoveEvalResult,
  PositionAnalysis,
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
}

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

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

export async function reviewGame(moves: string[], depth = 12): Promise<GameReviewResult> {
  const res = await fetch(`${API_BASE}/api/engine/review-game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ moves, depth }),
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

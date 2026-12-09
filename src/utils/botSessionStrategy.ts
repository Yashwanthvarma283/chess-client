import { Chess } from 'chess.js';
import { OPENING_LESSONS, lookupLessonProgress } from '../data/openings';
import type { EngineLine, OpeningLesson } from '../types/chess';

export interface BotSessionState {
  active: boolean;
  openingName?: string;
  preferredMoves: string[];
  styleRule?: string;
  directives: string[];
}

export const INITIAL_BOT_SESSION: BotSessionState = {
  active: false,
  openingName: undefined,
  preferredMoves: [],
  styleRule: undefined,
  directives: [],
};

interface KnownSetup {
  keywords: string[];
  name: string;
  whiteMoves?: string[];
  blackMoves?: string[];
}

const KNOWN_OPENING_SETUPS: KnownSetup[] = [
  {
    keywords: ['london'],
    name: 'London System',
    whiteMoves: ['d4', 'Bf4', 'e3', 'Nf3', 'c3', 'Nbd2', 'Bd3', 'O-O', 'h3'],
    blackMoves: ['d5', 'Bf5', 'e6', 'Nf6', 'c6', 'Nbd7', 'Bd6', 'O-O'],
  },
  {
    keywords: ['colle'],
    name: 'Colle System',
    whiteMoves: ['d4', 'Nf3', 'e3', 'Bd3', 'c3', 'Nbd2', 'O-O'],
  },
  {
    keywords: ['torre'],
    name: 'Torre Attack',
    whiteMoves: ['d4', 'Nf3', 'Bg5', 'e3', 'c3', 'Nbd2', 'Bd3', 'O-O'],
  },
  {
    keywords: ['stonewall'],
    name: 'Stonewall Attack',
    whiteMoves: ['d4', 'e3', 'Bd3', 'f4', 'Nf3', 'c3', 'O-O'],
  },
  {
    keywords: ['italian', 'giuoco'],
    name: 'Italian Game',
    whiteMoves: ['e4', 'Nf3', 'Bc4', 'c3', 'd3', 'O-O'],
  },
  {
    keywords: ['ruy lopez', 'spanish'],
    name: 'Ruy Lopez',
    whiteMoves: ['e4', 'Nf3', 'Bb5', 'O-O', 'Re1', 'c3', 'd4'],
  },
  {
    keywords: ["queen's gambit", 'queens gambit'],
    name: "Queen's Gambit",
    whiteMoves: ['d4', 'c4', 'Nc3', 'Nf3', 'Bg5', 'e3'],
  },
  {
    keywords: ["king's gambit", 'kings gambit'],
    name: "King's Gambit",
    whiteMoves: ['e4', 'f4', 'Nf3', 'Bc4'],
  },
  {
    keywords: ['vienna'],
    name: 'Vienna Game',
    whiteMoves: ['e4', 'Nc3', 'Bc4', 'f4'],
  },
  {
    keywords: ['english'],
    name: 'English Opening',
    whiteMoves: ['c4', 'Nc3', 'g3', 'Bg2', 'Nf3', 'O-O'],
  },
  {
    keywords: ['sicilian'],
    name: 'Sicilian Defense',
    blackMoves: ['c5', 'd6', 'Nf6', 'a6', 'e6', 'Be7', 'O-O'],
  },
  {
    keywords: ['caro-kann', 'caro kann'],
    name: 'Caro-Kann Defense',
    blackMoves: ['c6', 'd5', 'Bf5', 'e6', 'Nd7', 'Ngf6'],
  },
  {
    keywords: ['french'],
    name: 'French Defense',
    blackMoves: ['e6', 'd5', 'c5', 'Nc6', 'Nf6'],
  },
  {
    keywords: ["king's indian", 'kings indian'],
    name: "King's Indian Defense",
    blackMoves: ['Nf6', 'g6', 'Bg7', 'd6', 'O-O', 'e5'],
  },
  {
    keywords: ['scandinavian'],
    name: 'Scandinavian Defense',
    blackMoves: ['d5', 'Qxd5', 'Qa5', 'Nf6', 'c6'],
  },
];

export function normalizeSan(san: string): string {
  return san.replace(/[+#!?]+$/g, '').trim();
}

function getMoveSignature(san: string): string {
  const clean = normalizeSan(san);
  if (clean === 'O-O' || clean === 'O-O-O') return clean;
  // Normalize disambiguation like Nbd2 vs Nd2 into piece + destination square
  const m = clean.match(/^([KQRBN])?[a-h]?[1-8]?x?([a-h][1-8])(?:=[QRBN])?$/);
  if (!m) return clean;
  return `${m[1] ?? 'P'}${m[2]}`;
}

export function inferSetupMoves(
  openingName: string | undefined,
  directives: string[],
  botColor: 'w' | 'b',
): string[] {
  const haystack = `${openingName ?? ''} ${directives.join(' ')}`.toLowerCase();
  if (!haystack.trim()) return [];
  for (const setup of KNOWN_OPENING_SETUPS) {
    if (setup.keywords.some((kw) => haystack.includes(kw))) {
      const list = botColor === 'w' ? setup.whiteMoves : setup.blackMoves;
      if (list && list.length > 0) return list;
    }
  }
  return [];
}

export function findMatchingLesson(
  openingName: string | undefined,
  directives: string[],
  botColor: 'w' | 'b',
): OpeningLesson | null {
  const query = `${openingName ?? ''} ${directives.join(' ')}`.toLowerCase().trim();
  if (!query) return null;
  for (const lesson of OPENING_LESSONS) {
    if (lesson.color !== botColor) continue;
    const lname = lesson.name.toLowerCase();
    const lid = lesson.id.replace(/-/g, ' ');
    if (
      (openingName && lname.includes(openingName.toLowerCase())) ||
      query.includes(lid) ||
      query.includes(lname)
    ) {
      return lesson;
    }
  }
  return null;
}

function findLegalMoveMatchingSan(chess: Chess, targetSan: string): { san: string; uci: string } | null {
  const cleanTarget = normalizeSan(targetSan);
  const targetSig = getMoveSignature(targetSan);
  const legal = chess.moves({ verbose: true });

  // Exact normalized SAN match first
  for (const m of legal) {
    if (normalizeSan(m.san) === cleanTarget) {
      return { san: m.san, uci: `${m.from}${m.to}${m.promotion ?? ''}` };
    }
  }

  // Signature fallback (handles Nbd2 vs Nd2)
  for (const m of legal) {
    if (getMoveSignature(m.san) === targetSig) {
      return { san: m.san, uci: `${m.from}${m.to}${m.promotion ?? ''}` };
    }
  }

  return null;
}

function botWinPercent(line: EngineLine, botColor: 'w' | 'b'): number {
  return botColor === 'w' ? line.winPercentWhite : 100 - line.winPercentWhite;
}

function isMoveSoundInAnalysis(
  uci: string,
  lines: EngineLine[] | undefined,
  botColor: 'w' | 'b',
  maxWinLoss = 12,
): boolean {
  if (!lines || lines.length === 0) return true;
  const bestWin = botWinPercent(lines[0], botColor);
  const match = lines.find((l) => l.pvUci[0] === uci);
  if (!match) {
    // If move isn't even in top MultiPV lines and best line isn't overwhelmingly winning, avoid blundering
    return false;
  }
  return bestWin - botWinPercent(match, botColor) <= maxWinLoss;
}

/**
 * Selects the best move UCI for a session rule (e.g. London System, custom preferred moves,
 * or style directive) while verifying tactical safety against Stockfish MultiPV lines.
 * Returns null if normal skill-based Stockfish move selection should run instead.
 */
export function selectSessionMoveUci(
  fen: string,
  historyNodes: Array<{ color: 'w' | 'b'; san: string }>,
  botColor: 'w' | 'b',
  session: BotSessionState,
  analysisLines?: EngineLine[],
): string | null {
  if (!session.active) return null;

  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  if (chess.isGameOver() || chess.turn() !== botColor) return null;

  // Track moves already played by the bot so setup moves aren't repeated if retreated/exchanged
  const botPlayedSigs = new Set(
    historyNodes.filter((m) => m.color === botColor).map((m) => getMoveSignature(m.san)),
  );

  // 1. Check catalog lesson tree if matching the requested opening and color
  const matchedLesson = findMatchingLesson(session.openingName, session.directives, botColor);
  if (matchedLesson) {
    const progress = lookupLessonProgress(
      matchedLesson,
      historyNodes.map((m) => m.san),
    );
    if (progress.isOnBook && progress.nextBookMoves.length > 0) {
      const bookPick =
        progress.nextBookMoves.find((m) => m.tag === 'mainline') ?? progress.nextBookMoves[0];
      const legalMatch = findLegalMoveMatchingSan(chess, bookPick.san);
      if (
        legalMatch &&
        (historyNodes.length <= 1 || isMoveSoundInAnalysis(legalMatch.uci, analysisLines, botColor, 14))
      ) {
        return legalMatch.uci;
      }
    }
  }

  // 2. Check ordered setup/system moves (from AI SET_SESSION_STRATEGY or known setup table)
  const inferred = inferSetupMoves(session.openingName, session.directives, botColor);
  const setupQueue =
    session.preferredMoves.length > 0 ? session.preferredMoves : inferred;

  for (const candSan of setupQueue) {
    const sig = getMoveSignature(candSan);
    if (botPlayedSigs.has(sig)) continue;

    const legalMatch = findLegalMoveMatchingSan(chess, candSan);
    if (!legalMatch) continue;

    // On move 1 (ply <= 1), standard opening system moves like 1. d4 or 1... c5 are always safe
    if (
      historyNodes.length <= 1 ||
      isMoveSoundInAnalysis(legalMatch.uci, analysisLines, botColor, 13)
    ) {
      return legalMatch.uci;
    }
  }

  // 3. Apply style bias across sound Stockfish MultiPV lines if a style directive exists
  const styleText = `${session.styleRule ?? ''} ${session.directives.join(' ')}`.toLowerCase();
  if (analysisLines && analysisLines.length > 1 && styleText.trim()) {
    const bestWin = botWinPercent(analysisLines[0], botColor);
    const soundLines = analysisLines.filter(
      (l) => l.pvUci[0] && bestWin - botWinPercent(l, botColor) <= 7,
    );

    if (soundLines.length > 1) {
      const verboseMoves = chess.moves({ verbose: true });
      const byUci = new Map(
        verboseMoves.map((m) => [`${m.from}${m.to}${m.promotion ?? ''}`, m]),
      );

      if (styleText.includes('avoid queen trade') || styleText.includes('keep queen')) {
        const noQTrade = soundLines.find((l) => {
          const m = byUci.get(l.pvUci[0]);
          return m && !(m.piece === 'q' && m.captured === 'q');
        });
        if (noQTrade) return noQTrade.pvUci[0];
      }

      if (styleText.includes('trade queen')) {
        const qTrade = soundLines.find((l) => {
          const m = byUci.get(l.pvUci[0]);
          return m && m.piece === 'q' && m.captured === 'q';
        });
        if (qTrade) return qTrade.pvUci[0];
      }

      if (
        styleText.includes('aggressive') ||
        styleText.includes('attack') ||
        styleText.includes('gambit')
      ) {
        const agg = soundLines.find((l) => {
          const m = byUci.get(l.pvUci[0]);
          return m && (m.captured || m.san.includes('+'));
        });
        if (agg) return agg.pvUci[0];
      }
    }
  }

  return null;
}

/**
 * Local fallback move if Stockfish server is unavailable or times out,
 * ensuring Play as Black / vs-bot never stalls waiting for White's first move.
 */
export function pickFallbackBotMoveUci(
  fen: string,
  historyNodes: Array<{ color: 'w' | 'b'; san: string }>,
  botColor: 'w' | 'b',
  session?: BotSessionState,
): string | null {
  try {
    const chess = new Chess(fen);
    if (chess.isGameOver() || chess.turn() !== botColor) return null;

    if (session?.active) {
      const setupPick = selectSessionMoveUci(fen, historyNodes, botColor, session, undefined);
      if (setupPick) return setupPick;
    }

    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) return null;

    if (historyNodes.length === 0 && botColor === 'w') {
      const openers = ['e4', 'd4', 'Nf3', 'c4'];
      const picked = openers[Math.floor(Math.random() * openers.length)];
      const m = legal.find((x) => x.san === picked);
      if (m) return `${m.from}${m.to}`;
    }

    // Prefer checks/captures/central moves over random edge pawn pushes
    const prioritized =
      legal.find((m) => m.san.includes('+')) ??
      legal.find((m) => Boolean(m.captured)) ??
      legal.find((m) => ['e4', 'd4', 'e5', 'd5', 'c4', 'c5', 'Nf3', 'Nc3', 'Nf6', 'Nc6'].includes(m.san)) ??
      legal[0];

    return `${prioritized.from}${prioritized.to}${prioritized.promotion ?? ''}`;
  } catch {
    return null;
  }
}

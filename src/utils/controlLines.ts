import { Chess } from 'chess.js';

export const CONTROL_GREEN = 'rgba(34, 197, 94, 0.80)';
export const CONTROL_RED = 'rgba(239, 68, 68, 0.82)';

export interface ControlArrow {
  from: string;
  to: string;
  color: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const CENTER_16 = new Set([
  'c3', 'd3', 'e3', 'f3',
  'c4', 'd4', 'e4', 'f4',
  'c5', 'd5', 'e5', 'f5',
  'c6', 'd6', 'e6', 'f6',
]);
const CORE_CENTER = new Set(['d4', 'e4', 'd5', 'e5']);

const ROOK_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const BISHOP_DIRS: ReadonlyArray<[number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

const QUEEN_DIRS: ReadonlyArray<[number, number]> = [...ROOK_DIRS, ...BISHOP_DIRS];

const KNIGHT_JUMPS: ReadonlyArray<[number, number]> = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];

export function isValidSquare(sq: string): boolean {
  return /^[a-h][1-8]$/.test(sq);
}

function sqToCoords(sq: string): [number, number] | null {
  if (!isValidSquare(sq)) return null;
  return [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
}

function coordsToSq(f: number, r: number): string | null {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return `${FILES[f]}${r + 1}`;
}

export function fenToPiecesRecord(fen: string): Record<string, string> {
  const map: Record<string, string> = {};
  const boardPart = fen.split(' ')[0];
  if (!boardPart) return map;
  const rows = boardPart.split('/');
  if (rows.length !== 8) return map;

  for (let rowIdx = 0; rowIdx < 8; rowIdx++) {
    let col = 0;
    const rank = 8 - rowIdx;
    for (const ch of rows[rowIdx]) {
      if (ch >= '1' && ch <= '8') {
        col += Number(ch);
      } else {
        const color = ch === ch.toUpperCase() ? 'w' : 'b';
        const type = ch.toUpperCase();
        if (col >= 0 && col < 8 && ['K', 'Q', 'R', 'B', 'N', 'P'].includes(type)) {
          map[`${FILES[col]}${rank}`] = `${color}${type}`;
        }
        col += 1;
      }
    }
  }
  return map;
}

function isHomePawnRank(color: 'w' | 'b', sq: string): boolean {
  const rank = sq[1];
  return (color === 'w' && rank === '2') || (color === 'b' && rank === '7');
}

function isHomeBackRank(color: 'w' | 'b', sq: string): boolean {
  const rank = sq[1];
  return (color === 'w' && (rank === '1' || rank === '2')) || (color === 'b' && (rank === '8' || rank === '7'));
}

interface RawTarget {
  to: string;
  isRayTip: boolean;
  steps: number;
}

function computePieceControlTargets(
  pieces: Record<string, string>,
  sq: string,
  pieceCode: string,
  totalPieces: number,
  forceFullForPiece: boolean,
): RawTarget[] {
  const coords = sqToCoords(sq);
  if (!coords || pieceCode.length < 2) return [];
  const [f, r] = coords;
  const color = pieceCode[0] as 'w' | 'b';
  const type = pieceCode[1].toUpperCase();
  const targets: RawTarget[] = [];

  if (type === 'Q' || type === 'R' || type === 'B') {
    const dirs = type === 'Q' ? QUEEN_DIRS : type === 'R' ? ROOK_DIRS : BISHOP_DIRS;
    for (const [df, dr] of dirs) {
      let cf = f + df;
      let cr = r + dr;
      let steps = 0;
      let terminalSq: string | null = null;
      while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
        steps += 1;
        const nextSq = `${FILES[cf]}${cr + 1}`;
        terminalSq = nextSq;
        if (pieces[nextSq]) {
          break; // Control ray terminates at first blocker (defending own or attacking enemy)
        }
        cf += df;
        cr += dr;
      }
      if (!terminalSq) continue;

      const blocker = pieces[terminalSq];
      // On crowded full boards, skip 1-square rays hitting an unmoved friendly pawn on rank 2/7
      if (
        !forceFullForPiece &&
        totalPieces > 14 &&
        steps === 1 &&
        blocker &&
        blocker[0] === color &&
        blocker[1].toUpperCase() === 'P' &&
        isHomePawnRank(color, terminalSq)
      ) {
        continue;
      }
      targets.push({ to: terminalSq, isRayTip: true, steps });
    }
  } else if (type === 'N') {
    for (const [df, dr] of KNIGHT_JUMPS) {
      const target = coordsToSq(f + df, r + dr);
      if (!target) continue;
      const occupant = pieces[target];
      if (
        !forceFullForPiece &&
        totalPieces > 16 &&
        occupant &&
        occupant[0] === color &&
        isHomeBackRank(color, target)
      ) {
        continue;
      }
      targets.push({ to: target, isRayTip: false, steps: 1 });
    }
  } else if (type === 'P') {
    const dir = color === 'w' ? 1 : -1;
    for (const df of [-1, 1]) {
      const target = coordsToSq(f + df, r + dir);
      if (!target) continue;
      const occupant = pieces[target];
      const attacksEnemy = Boolean(occupant && occupant[0] !== color);
      if (
        forceFullForPiece ||
        totalPieces <= 12 ||
        attacksEnemy ||
        CORE_CENTER.has(target)
      ) {
        targets.push({ to: target, isRayTip: false, steps: 1 });
      }
    }
  } else if (type === 'K') {
    for (const [df, dr] of QUEEN_DIRS) {
      const target = coordsToSq(f + df, r + dr);
      if (!target) continue;
      const occupant = pieces[target];
      const attacksEnemy = Boolean(occupant && occupant[0] !== color);
      if (
        forceFullForPiece ||
        (totalPieces <= 10 && (!occupant || occupant[0] !== color)) ||
        attacksEnemy
      ) {
        targets.push({ to: target, isRayTip: false, steps: 1 });
      }
    }
  }

  return targets;
}

function doesPieceAttackSquare(
  pieces: Record<string, string>,
  fromSq: string,
  pieceCode: string,
  targetSq: string,
): boolean {
  const from = sqToCoords(fromSq);
  const target = sqToCoords(targetSq);
  if (!from || !target || fromSq === targetSq) return false;
  const [f1, r1] = from;
  const [f2, r2] = target;
  const color = pieceCode[0] as 'w' | 'b';
  const type = pieceCode[1].toUpperCase();
  const df = f2 - f1;
  const dr = r2 - r1;

  if (type === 'P') {
    const dir = color === 'w' ? 1 : -1;
    return dr === dir && Math.abs(df) === 1;
  }
  if (type === 'N') {
    return (Math.abs(df) === 1 && Math.abs(dr) === 2) || (Math.abs(df) === 2 && Math.abs(dr) === 1);
  }
  if (type === 'K') {
    return Math.abs(df) <= 1 && Math.abs(dr) <= 1;
  }
  if (type === 'R' || type === 'B' || type === 'Q') {
    const isOrtho = df === 0 || dr === 0;
    const isDiag = Math.abs(df) === Math.abs(dr);
    if (type === 'R' && !isOrtho) return false;
    if (type === 'B' && !isDiag) return false;
    if (type === 'Q' && !isOrtho && !isDiag) return false;
    const stepF = df === 0 ? 0 : df > 0 ? 1 : -1;
    const stepR = dr === 0 ? 0 : dr > 0 ? 1 : -1;
    let cf = f1 + stepF;
    let cr = r1 + stepR;
    while (cf !== f2 || cr !== r2) {
      const mid = `${FILES[cf]}${cr + 1}`;
      if (pieces[mid]) return false;
      cf += stepF;
      cr += stepR;
    }
    return true;
  }
  return false;
}

export function mergeUniqueArrows(
  existing: ControlArrow[],
  incoming: ControlArrow[],
): ControlArrow[] {
  const seen = new Set(existing.map((a) => `${a.from}->${a.to}:${a.color}`));
  const result = [...existing];
  for (const a of incoming) {
    if (!isValidSquare(a.from) || !isValidSquare(a.to) || a.from === a.to) continue;
    const key = `${a.from}->${a.to}:${a.color}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(a);
    }
  }
  return result;
}

/**
 * Computes green (user's control) and red (opponent's control) chessboard arrows
 * directly from a piece map or FEN (works even on incomplete custom positions).
 */
export function computeControlLinesFromPieces(
  pieces: Record<string, string>,
  myColor: 'w' | 'b',
  options?: { focusSquares?: string[] },
): ControlArrow[] {
  const entries = Object.entries(pieces).filter(([sq, p]) => isValidSquare(sq) && p.length >= 2);
  const totalPieces = entries.length;
  const focusSet = new Set(
    (options?.focusSquares ?? []).map((s) => s.toLowerCase()).filter(isValidSquare),
  );

  const arrows: ControlArrow[] = [];

  if (focusSet.size > 0) {
    let myGreenCount = 0;

    // 1. All control rays/squares radiating from focused squares
    for (const sq of focusSet) {
      const piece = pieces[sq];
      if (!piece) continue;
      const color = (piece[0] as 'w' | 'b') === myColor ? CONTROL_GREEN : CONTROL_RED;
      const targets = computePieceControlTargets(pieces, sq, piece, totalPieces, true);
      for (const t of targets) {
        arrows.push({ from: sq, to: t.to, color });
        if (color === CONTROL_GREEN) myGreenCount += 1;
      }
    }

    // 2. Pieces attacking or defending any focused square
    for (const [sq, piece] of entries) {
      const pieceColor = piece[0] as 'w' | 'b';
      const arrowColor = pieceColor === myColor ? CONTROL_GREEN : CONTROL_RED;
      for (const targetSq of focusSet) {
        if (sq === targetSq) continue;
        if (doesPieceAttackSquare(pieces, sq, piece, targetSq)) {
          arrows.push({ from: sq, to: targetSq, color: arrowColor });
          if (arrowColor === CONTROL_GREEN) myGreenCount += 1;
        }
      }
    }

    // 3. Ensure user's key active control is also visible if few/no green lines directly touch focusSquares
    if (myGreenCount < 2) {
      for (const [sq, piece] of entries) {
        if (piece[0] !== myColor || focusSet.has(sq)) continue;
        const targets = computePieceControlTargets(pieces, sq, piece, totalPieces, false);
        for (const t of targets) {
          const occupant = pieces[t.to];
          const hitsOpponent = Boolean(occupant && occupant[0] !== myColor);
          if (hitsOpponent || CENTER_16.has(t.to)) {
            arrows.push({ from: sq, to: t.to, color: CONTROL_GREEN });
          }
        }
      }
    }

    // Draw opponent (red) first so green (user) lines remain clearly visible if overlapping
    const red = arrows.filter((a) => a.color === CONTROL_RED);
    const green = arrows.filter((a) => a.color === CONTROL_GREEN);
    return mergeUniqueArrows([], [...red, ...green]);
  }

  // Full board control mode (used in Board Editor toggle or full-board explanations)
  for (const [sq, piece] of entries) {
    const color = (piece[0] as 'w' | 'b') === myColor ? CONTROL_GREEN : CONTROL_RED;
    const targets = computePieceControlTargets(pieces, sq, piece, totalPieces, false);
    for (const t of targets) {
      arrows.push({ from: sq, to: t.to, color });
    }
  }

  const red = arrows.filter((a) => a.color === CONTROL_RED);
  const green = arrows.filter((a) => a.color === CONTROL_GREEN);
  return mergeUniqueArrows([], [...red, ...green]);
}

export function computeControlLinesFromFen(
  fen: string,
  myColor: 'w' | 'b',
  options?: { focusSquares?: string[] },
): ControlArrow[] {
  return computeControlLinesFromPieces(fenToPiecesRecord(fen), myColor, options);
}

/**
 * Returns a valid FEN with active color switched to `targetTurn` (and en-passant cleared),
 * or null if the resulting position would leave the non-moving side in check.
 */
export function flipFenTurn(fen: string, targetTurn: 'w' | 'b'): string | null {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) return null;
  parts[1] = targetTurn;
  parts[3] = '-';
  const candidate = parts.join(' ');
  try {
    const probe = new Chess(candidate);
    return probe.fen();
  } catch {
    return null;
  }
}

export function getOpponentLegalMovesSan(fen: string): string[] {
  try {
    const c = new Chess(fen);
    const oppTurn = c.turn() === 'w' ? 'b' : 'w';
    const flipped = flipFenTurn(fen, oppTurn);
    if (!flipped) return [];
    return new Chess(flipped).moves();
  } catch {
    return [];
  }
}

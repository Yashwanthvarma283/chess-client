import { fenToPiecesRecord } from './controlLines';

export type LostPieceType = 'q' | 'r' | 'b' | 'n' | 'p';

export const LOST_PIECE_ORDER: LostPieceType[] = ['q', 'r', 'b', 'n', 'p'];

const STARTING_COUNTS: Record<LostPieceType, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const PIECE_VALUES: Record<LostPieceType, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
};

export interface LostPiecesSummary {
  whiteLost: LostPieceType[];
  blackLost: LostPieceType[];
  whiteMaterial: number;
  blackMaterial: number;
  /** Positive = White ahead in material, Negative = Black ahead */
  materialDiff: number;
}

export function computeLostPiecesFromPieces(
  pieces: Record<string, string>,
): LostPiecesSummary {
  const counts: Record<'w' | 'b', Record<LostPieceType, number>> = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };

  for (const code of Object.values(pieces)) {
    if (!code || code.length < 2) continue;
    const color = code[0] as 'w' | 'b';
    const type = code[1].toLowerCase() as LostPieceType;
    if ((color === 'w' || color === 'b') && type in STARTING_COUNTS) {
      counts[color][type] += 1;
    }
  }

  const whiteLost: LostPieceType[] = [];
  const blackLost: LostPieceType[] = [];
  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const type of LOST_PIECE_ORDER) {
    const wOn = counts.w[type];
    const bOn = counts.b[type];
    whiteMaterial += wOn * PIECE_VALUES[type];
    blackMaterial += bOn * PIECE_VALUES[type];

    const wMissing = Math.max(0, STARTING_COUNTS[type] - wOn);
    const bMissing = Math.max(0, STARTING_COUNTS[type] - bOn);
    for (let i = 0; i < wMissing; i++) whiteLost.push(type);
    for (let i = 0; i < bMissing; i++) blackLost.push(type);
  }

  return {
    whiteLost,
    blackLost,
    whiteMaterial,
    blackMaterial,
    materialDiff: whiteMaterial - blackMaterial,
  };
}

export function computeLostPiecesFromFen(fen: string): LostPiecesSummary {
  return computeLostPiecesFromPieces(fenToPiecesRecord(fen));
}

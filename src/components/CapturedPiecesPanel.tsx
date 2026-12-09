import { useMemo } from 'react';
import {
  computeLostPiecesFromFen,
  computeLostPiecesFromPieces,
  type LostPieceType,
} from '../utils/capturedPieces';

interface CapturedPiecesPanelProps {
  fen?: string;
  pieces?: Record<string, string>;
  orientation?: 'white' | 'black';
}

const WHITE_GLYPHS: Record<LostPieceType, string> = {
  q: '♕',
  r: '♖',
  b: '♗',
  n: '♘',
  p: '♙',
};

const BLACK_GLYPHS: Record<LostPieceType, string> = {
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

const PIECE_NAMES: Record<LostPieceType, string> = {
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
  p: 'Pawn',
};

function SideLostGroup({
  color,
  lost,
  advantage,
}: {
  color: 'w' | 'b';
  lost: LostPieceType[];
  advantage: number;
}) {
  const glyphs = color === 'w' ? WHITE_GLYPHS : BLACK_GLYPHS;
  const label = color === 'w' ? 'White' : 'Black';

  return (
    <div className="flex flex-col gap-1 min-h-0">
      <div className="flex items-center justify-between gap-1 px-0.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {color === 'w' ? 'W' : 'B'} Lost
        </span>
        {advantage > 0 && (
          <span className="rounded-sm bg-emerald-500/20 px-1 py-0.2 font-mono text-[10px] font-bold text-emerald-400">
            +{advantage}
          </span>
        )}
      </div>

      {lost.length === 0 ? (
        <span className="px-0.5 text-[10px] text-[var(--text-muted)]">None</span>
      ) : (
        <div className="grid grid-cols-2 gap-1">
          {lost.map((type, idx) => (
            <span
              key={`${color}-${type}-${idx}`}
              title={`${label} ${PIECE_NAMES[type]} lost`}
              className={`flex h-6 w-6 items-center justify-center rounded-sm text-base leading-none border ${
                color === 'w'
                  ? 'bg-[#252922] text-[#F5F5EC] border-white/15'
                  : 'bg-[#D8DCCD] text-[#1A1D16] border-black/15'
              }`}
            >
              {glyphs[type]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function CapturedPiecesPanel({
  fen,
  pieces,
  orientation = 'white',
}: CapturedPiecesPanelProps) {
  const summary = useMemo(() => {
    if (pieces) return computeLostPiecesFromPieces(pieces);
    if (fen) return computeLostPiecesFromFen(fen);
    return {
      whiteLost: [],
      blackLost: [],
      whiteMaterial: 0,
      blackMaterial: 0,
      materialDiff: 0,
    };
  }, [fen, pieces]);

  const topColor: 'w' | 'b' = orientation === 'white' ? 'b' : 'w';
  const bottomColor: 'w' | 'b' = orientation === 'white' ? 'w' : 'b';

  const topLost = topColor === 'w' ? summary.whiteLost : summary.blackLost;
  const bottomLost = bottomColor === 'w' ? summary.whiteLost : summary.blackLost;

  const topAdv =
    topColor === 'w' ? Math.max(0, summary.materialDiff) : Math.max(0, -summary.materialDiff);
  const bottomAdv =
    bottomColor === 'w' ? Math.max(0, summary.materialDiff) : Math.max(0, -summary.materialDiff);

  return (
    <aside
      aria-label="Lost pieces"
      className="flex h-full w-16 shrink-0 flex-col justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-container)] p-1.5 select-none overflow-y-auto"
    >
      <SideLostGroup color={topColor} lost={topLost} advantage={topAdv} />
      <div className="my-1 h-px w-full bg-[var(--border-subtle)] shrink-0" />
      <SideLostGroup color={bottomColor} lost={bottomLost} advantage={bottomAdv} />
    </aside>
  );
}

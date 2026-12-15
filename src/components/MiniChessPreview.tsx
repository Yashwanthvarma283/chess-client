import { useMemo } from 'react';
import { Chess } from 'chess.js';

interface MiniChessPreviewProps {
  movesSan: string[];
  orientation?: 'white' | 'black';
  isGambit?: boolean;
}

const PIECE_UNICODE: Record<string, string> = {
  wp: '♙',
  wn: '♘',
  wb: '♗',
  wr: '♖',
  wq: '♕',
  wk: '♔',
  bp: '♟',
  bn: '♞',
  bb: '♝',
  br: '♜',
  bq: '♛',
  bk: '♚',
};

export function MiniChessPreview({
  movesSan,
  orientation = 'white',
  isGambit = false,
}: MiniChessPreviewProps) {
  const { board, lastFrom, lastTo } = useMemo(() => {
    const c = new Chess();
    let fromSq = '';
    let toSq = '';
    for (const san of movesSan.slice(0, 6)) {
      try {
        const res = c.move(san);
        if (res) {
          fromSq = res.from;
          toSq = res.to;
        }
      } catch {
        break;
      }
    }
    return { board: c.board(), lastFrom: fromSq, lastTo: toSq };
  }, [movesSan]);

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const lightSq = isGambit ? '#F0D9B5' : '#EEEED2';
  const darkSq = isGambit ? '#B58863' : '#769656';

  const squares: Array<{
    key: string;
    x: number;
    y: number;
    isLight: boolean;
    highlighted: boolean;
    piece: { type: string; color: string } | null;
  }> = [];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const boardRow = orientation === 'white' ? row : 7 - row;
      const boardCol = orientation === 'white' ? col : 7 - col;
      const sqName = `${files[boardCol]}${8 - boardRow}`;
      const isLight = (boardRow + boardCol) % 2 === 0;
      const piece = board[boardRow][boardCol];
      squares.push({
        key: sqName,
        x: col * 16,
        y: row * 16,
        isLight,
        highlighted: sqName === lastFrom || sqName === lastTo,
        piece: piece ? { type: piece.type, color: piece.color } : null,
      });
    }
  }

  return (
    <svg
      viewBox="0 0 128 128"
      className="h-full w-full rounded overflow-hidden border border-black/30 shadow-inner select-none"
      aria-hidden="true"
    >
      {squares.map((sq) => {
        const fill = sq.highlighted
          ? sq.isLight
            ? '#F6F669'
            : '#BACA2B'
          : sq.isLight
            ? lightSq
            : darkSq;
        const glyph = sq.piece ? PIECE_UNICODE[`${sq.piece.color}${sq.piece.type}`] : '';
        return (
          <g key={sq.key}>
            <rect x={sq.x} y={sq.y} width={16} height={16} fill={fill} />
            {glyph && (
              <text
                x={sq.x + 8}
                y={sq.y + 12.2}
                textAnchor="middle"
                fontSize="12"
                fill={sq.piece?.color === 'w' ? '#FFFFFF' : '#1E1D1A'}
                stroke={sq.piece?.color === 'w' ? '#262421' : 'none'}
                strokeWidth={sq.piece?.color === 'w' ? '0.45' : '0'}
              >
                {glyph}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

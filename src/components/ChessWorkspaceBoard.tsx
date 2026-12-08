import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { CLASSIFICATION_META } from './ClassificationBadge';
import type { MoveClassification } from '../types/chess';

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}

export type BoardTheme = 'green' | 'wood' | 'slate';

const BOARD_THEMES: Record<BoardTheme, { light: string; dark: string }> = {
  green: { light: '#EEEED2', dark: '#769656' },
  wood: { light: '#F0D9B5', dark: '#B58863' },
  slate: { light: '#DEE3E6', dark: '#8CA2AD' },
};

interface ChessWorkspaceBoardProps {
  fen: string;
  orientation?: 'white' | 'black';
  boardTheme?: BoardTheme;
  interactive?: boolean;
  allowedTurn?: 'w' | 'b' | 'both';
  lastMove?: {
    from: string;
    to: string;
    classification?: MoveClassification;
  } | null;
  arrows?: BoardArrow[];
  onMove: (from: string, to: string, promotion?: string) => boolean | Promise<boolean>;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export function ChessWorkspaceBoard({
  fen,
  orientation = 'white',
  boardTheme = 'green',
  interactive = true,
  allowedTurn = 'both',
  lastMove,
  arrows = [],
  onMove,
}: ChessWorkspaceBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [boardWidth, setBoardWidth] = useState(520);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);

  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
  }, [fen]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const maxH = Math.max(260, window.innerHeight - 235);
      const next = Math.max(260, Math.min(Math.floor(rect.width), maxH, 540));
      setBoardWidth(next);
    };

    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const canInteractNow =
    interactive && !chess.isGameOver() && (allowedTurn === 'both' || allowedTurn === chess.turn());

  const legalMovesFromSelected = useMemo(() => {
    if (!selectedSquare || !canInteractNow) return [];
    return chess.moves({ square: selectedSquare, verbose: true });
  }, [chess, selectedSquare, canInteractNow]);

  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (lastMove) {
      styles[lastMove.from] = { backgroundColor: 'rgba(186, 202, 43, 0.55)' };
      styles[lastMove.to] = { backgroundColor: 'rgba(186, 202, 43, 0.72)' };
    }

    if (selectedSquare) {
      styles[selectedSquare] = { backgroundColor: 'rgba(52, 211, 153, 0.42)' };
    }

    for (const m of legalMovesFromSelected) {
      const targetHasPiece = Boolean(chess.get(m.to as Square));
      styles[m.to] = {
        ...styles[m.to],
        background: targetHasPiece
          ? 'radial-gradient(circle, transparent 58%, rgba(16, 185, 129, 0.55) 60%)'
          : 'radial-gradient(circle, rgba(16, 185, 129, 0.55) 22%, transparent 24%)',
      };
    }

    // Highlight king in check
    if (chess.inCheck()) {
      const turn = chess.turn();
      const board = chess.board();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const piece = board[r][c];
          if (piece && piece.type === 'k' && piece.color === turn) {
            const sq = `${FILES[c]}${8 - r}`;
            styles[sq] = {
              ...styles[sq],
              background: 'radial-gradient(circle, rgba(239, 68, 68, 0.85) 0%, rgba(239, 68, 68, 0.35) 68%, transparent 75%)',
            };
          }
        }
      }
    }

    return styles;
  }, [chess, lastMove, selectedSquare, legalMovesFromSelected]);

  const tryMove = (from: Square, to: Square, promotion?: string): boolean => {
    if (!canInteractNow) return false;
    const probe = new Chess(fen);
    try {
      const result = probe.move({ from, to, promotion: promotion ?? 'q' });
      if (!result) return false;

      // Check if this is an actual pawn promotion without explicit choice yet
      const movingPiece = chess.get(from);
      const isPromo =
        movingPiece?.type === 'p' &&
        ((movingPiece.color === 'w' && to[1] === '8') ||
          (movingPiece.color === 'b' && to[1] === '1'));

      if (isPromo && !promotion) {
        setPendingPromotion({ from, to });
        return false;
      }

      setSelectedSquare(null);
      setPendingPromotion(null);
      onMove(from, to, isPromo ? (promotion ?? 'q') : undefined);
      return true;
    } catch {
      return false;
    }
  };

  const handleSquareClick = (square: Square) => {
    if (!canInteractNow) return;

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      const isLegalTarget = legalMovesFromSelected.some((m) => m.to === square);
      if (isLegalTarget) {
        tryMove(selectedSquare, square);
        return;
      }
    }

    const piece = chess.get(square);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const handlePieceDrop = (sourceSquare: Square, targetSquare: Square, piece: string): boolean => {
    if (!canInteractNow) return false;
    // react-chessboard handles promotion dialog if needed, or we inspect piece string like 'wQ'
    const promoChar =
      piece && piece.length === 2 && ['Q', 'R', 'B', 'N'].includes(piece[1])
        ? piece[1].toLowerCase()
        : undefined;
    const movingPiece = chess.get(sourceSquare);
    const isPromo =
      movingPiece?.type === 'p' &&
      ((movingPiece.color === 'w' && targetSquare[1] === '8') ||
        (movingPiece.color === 'b' && targetSquare[1] === '1'));

    return tryMove(sourceSquare, targetSquare, isPromo ? promoChar ?? 'q' : undefined);
  };

  // Compute grid position for move classification badge overlay
  const badgeOverlay = useMemo(() => {
    if (!lastMove?.classification) return null;
    const fileIdx = FILES.indexOf(lastMove.to[0]);
    const rankIdx = RANKS.indexOf(lastMove.to[1]);
    if (fileIdx < 0 || rankIdx < 0) return null;

    const col = orientation === 'white' ? fileIdx : 7 - fileIdx;
    const row = orientation === 'white' ? rankIdx : 7 - rankIdx;
    const meta = CLASSIFICATION_META[lastMove.classification];

    return { col, row, meta };
  }, [lastMove, orientation]);

  const customArrows = useMemo(
    () => arrows.map((a) => [a.from as Square, a.to as Square, a.color] as [Square, Square, string]),
    [arrows],
  );

  return (
    <div ref={containerRef} className="relative flex w-full items-center justify-center">
      <div
        className="relative overflow-hidden rounded border-2 border-[var(--border-subtle)]"
        style={{ width: boardWidth, height: boardWidth }}
      >
        <Chessboard
          id="studio-board"
          position={fen}
          boardWidth={boardWidth}
          boardOrientation={orientation}
          arePiecesDraggable={canInteractNow}
          onPieceDrop={handlePieceDrop}
          onSquareClick={handleSquareClick}
          customSquareStyles={customSquareStyles}
          customArrows={customArrows}
          customDarkSquareStyle={{ backgroundColor: BOARD_THEMES[boardTheme].dark }}
          customLightSquareStyle={{ backgroundColor: BOARD_THEMES[boardTheme].light }}
          animationDuration={180}
        />

        {/* Classification badge on destination square */}
        {badgeOverlay && (
          <div
            className="pointer-events-none absolute z-20 flex items-start justify-end p-0.5"
            style={{
              width: `${100 / 8}%`,
              height: `${100 / 8}%`,
              left: `${(badgeOverlay.col * 100) / 8}%`,
              top: `${(badgeOverlay.row * 100) / 8}%`,
            }}
          >
            <span
              className="flex h-5 min-w-5 items-center justify-center rounded-full border border-stone-950/60 px-1 text-[10px] font-extrabold text-white shadow-md"
              style={{ backgroundColor: badgeOverlay.meta.badgeHex }}
              title={badgeOverlay.meta.label}
            >
              {badgeOverlay.meta.symbol}
            </span>
          </div>
        )}

        {/* Clean Promotion Modal */}
        {pendingPromotion && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-xs">
            <div className="rounded-xl border border-stone-700 bg-[#23211e] p-4 shadow-2xl">
              <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-stone-300">
                Promote Pawn To
              </p>
              <div className="flex gap-2">
                {(
                  [
                    { key: 'q', label: 'Queen', icon: '♕' },
                    { key: 'r', label: 'Rook', icon: '♖' },
                    { key: 'b', label: 'Bishop', icon: '♗' },
                    { key: 'n', label: 'Knight', icon: '♘' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    onClick={() => tryMove(pendingPromotion.from, pendingPromotion.to, p.key)}
                    className="flex h-14 w-14 flex-col items-center justify-center rounded-lg border border-stone-700 bg-stone-800 hover:border-emerald-500 hover:bg-stone-700 transition"
                  >
                    <span className="text-2xl leading-none">{p.icon}</span>
                    <span className="mt-1 text-[10px] text-stone-300">{p.label}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setPendingPromotion(null)}
                className="mt-3 w-full rounded-md py-1 text-xs text-stone-400 hover:bg-stone-800 hover:text-stone-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import {
  ArrowUpDown,
  Eraser,
  MousePointer,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { analyzePosition, streamCoachChat, type CoachContextPayload } from '../services/api';
import { AiCoachPanel } from './AiCoachPanel';
import { EvalBar } from './EvalBar';
import type { BoardTheme } from './ChessWorkspaceBoard';
import { playChessSound } from '../utils/sounds';
import type { BoardAction, CoachMessage, EngineLine } from '../types/chess';

type PieceCode =
  | 'wK'
  | 'wQ'
  | 'wR'
  | 'wB'
  | 'wN'
  | 'wP'
  | 'bK'
  | 'bQ'
  | 'bR'
  | 'bB'
  | 'bN'
  | 'bP';

type EditorTool = 'move' | 'erase' | PieceCode;

const BOARD_THEMES: Record<BoardTheme, { light: string; dark: string }> = {
  green: { light: '#EEEED2', dark: '#769656' },
  wood: { light: '#F0D9B5', dark: '#B58863' },
  slate: { light: '#DEE3E6', dark: '#8CA2AD' },
};

const WHITE_PALETTE: Array<{ code: PieceCode; label: string; glyph: string }> = [
  { code: 'wK', label: 'White King', glyph: '♔' },
  { code: 'wQ', label: 'White Queen', glyph: '♕' },
  { code: 'wR', label: 'White Rook', glyph: '♖' },
  { code: 'wB', label: 'White Bishop', glyph: '♗' },
  { code: 'wN', label: 'White Knight', glyph: '♘' },
  { code: 'wP', label: 'White Pawn', glyph: '♙' },
];

const BLACK_PALETTE: Array<{ code: PieceCode; label: string; glyph: string }> = [
  { code: 'bK', label: 'Black King', glyph: '♚' },
  { code: 'bQ', label: 'Black Queen', glyph: '♛' },
  { code: 'bR', label: 'Black Rook', glyph: '♜' },
  { code: 'bB', label: 'Black Bishop', glyph: '♝' },
  { code: 'bN', label: 'Black Knight', glyph: '♞' },
  { code: 'bP', label: 'Black Pawn', glyph: '♟' },
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function fenToPiecesMap(fen: string): Record<string, PieceCode> {
  const map: Record<string, PieceCode> = {};
  const boardPart = fen.split(' ')[0];
  const rows = boardPart.split('/');
  for (let r = 0; r < 8; r++) {
    let fileIdx = 0;
    for (const ch of rows[r] || '') {
      if (/\d/.test(ch)) {
        fileIdx += Number(ch);
      } else {
        const sq = `${FILES[fileIdx]}${8 - r}`;
        const color = ch === ch.toUpperCase() ? 'w' : 'b';
        map[sq] = `${color}${ch.toUpperCase()}` as PieceCode;
        fileIdx++;
      }
    }
  }
  return map;
}

function piecesMapToFen(
  pieces: Record<string, PieceCode>,
  turn: 'w' | 'b',
  castling: { K: boolean; Q: boolean; k: boolean; q: boolean },
): string {
  const ranks: string[] = [];
  for (let r = 8; r >= 1; r--) {
    let empty = 0;
    let row = '';
    for (let f = 0; f < 8; f++) {
      const sq = `${FILES[f]}${r}`;
      const p = pieces[sq];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        const letter = p[1];
        row += p[0] === 'w' ? letter.toUpperCase() : letter.toLowerCase();
      }
    }
    if (empty > 0) row += String(empty);
    ranks.push(row);
  }

  let castleStr = '';
  if (castling.K && pieces.e1 === 'wK' && pieces.h1 === 'wR') castleStr += 'K';
  if (castling.Q && pieces.e1 === 'wK' && pieces.a1 === 'wR') castleStr += 'Q';
  if (castling.k && pieces.e8 === 'bK' && pieces.h8 === 'bR') castleStr += 'k';
  if (castling.q && pieces.e8 === 'bK' && pieces.a8 === 'bR') castleStr += 'q';
  if (!castleStr) castleStr = '-';

  return `${ranks.join('/')} ${turn} ${castleStr} - 0 1`;
}

function validatePosition(
  pieces: Record<string, PieceCode>,
  fen: string,
): { valid: true } | { valid: false; reason: string } {
  const vals = Object.entries(pieces);
  const wKings = vals.filter(([, p]) => p === 'wK').length;
  const bKings = vals.filter(([, p]) => p === 'bK').length;
  if (wKings !== 1 || bKings !== 1) {
    return {
      valid: false,
      reason: 'Place exactly 1 White King and 1 Black King to find the best move.',
    };
  }
  for (const [sq, p] of vals) {
    if ((p === 'wP' || p === 'bP') && (sq[1] === '1' || sq[1] === '8')) {
      return { valid: false, reason: 'Pawns cannot be placed on the 1st or 8th rank.' };
    }
  }
  try {
    new Chess(fen);
    return { valid: true };
  } catch {
    return {
      valid: false,
      reason: 'Invalid position (make sure the side not to move is not already in check).',
    };
  }
}

interface BoardEditorPageProps {
  boardTheme: BoardTheme;
  showSuggestingArrows: boolean;
}

export function BoardEditorPage({
  boardTheme,
  showSuggestingArrows,
}: BoardEditorPageProps) {
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const [boardWidth, setBoardWidth] = useState(480);

  const [pieces, setPieces] = useState<Record<string, PieceCode>>(() =>
    fenToPiecesMap(new Chess().fen()),
  );
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [castling, setCastling] = useState({ K: true, Q: true, k: true, q: true });
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [tool, setTool] = useState<EditorTool>('wQ');
  const [fenInput, setFenInput] = useState('');

  // Engine analysis state
  const [engineLines, setEngineLines] = useState<EngineLine[]>([]);
  const [bestMoveSan, setBestMoveSan] = useState('');
  const [bestMoveUci, setBestMoveUci] = useState('');
  const [winPercentWhite, setWinPercentWhite] = useState(50);
  const [evalDisplay, setEvalDisplay] = useState('0.00');
  const [isEngineBusy, setIsEngineBusy] = useState(false);

  // Coach chat state
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);
  const [isCoachStreaming, setIsCoachStreaming] = useState(false);
  const coachAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const maxH = Math.max(250, window.innerHeight - 250);
      setBoardWidth(Math.max(250, Math.min(Math.floor(rect.width), maxH, 500)));
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    window.addEventListener('resize', update);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const currentFen = useMemo(
    () => piecesMapToFen(pieces, turn, castling),
    [pieces, turn, castling],
  );

  useEffect(() => {
    setFenInput(currentFen);
  }, [currentFen]);

  const validation = useMemo(
    () => validatePosition(pieces, currentFen),
    [pieces, currentFen],
  );

  // Auto-analyze whenever valid board or turn changes
  useEffect(() => {
    if (!validation.valid) {
      setEngineLines([]);
      setBestMoveSan('');
      setBestMoveUci('');
      return;
    }

    let cancelled = false;
    setIsEngineBusy(true);
    analyzePosition(currentFen, { depth: 14, multiPV: 3 })
      .then((res) => {
        if (cancelled) return;
        setEngineLines(res.lines);
        setBestMoveSan(res.bestMoveSan);
        setBestMoveUci(res.bestMoveUci);
        setWinPercentWhite(res.winPercentWhite);
        setEvalDisplay(res.evalDisplay);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsEngineBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentFen, validation.valid]);

  const handleSquareClick = (square: Square) => {
    if (tool === 'move') return;
    playChessSound('move');
    setPieces((prev) => {
      const next = { ...prev };
      if (tool === 'erase' || next[square] === tool) {
        delete next[square];
      } else {
        // Ensure only 1 king of each color
        if (tool === 'wK' || tool === 'bK') {
          for (const [sq, piece] of Object.entries(next)) {
            if (piece === tool) delete next[sq];
          }
        }
        next[square] = tool;
      }
      return next;
    });
  };

  const handlePieceDrop = (sourceSquare: Square, targetSquare: Square): boolean => {
    if (sourceSquare === targetSquare) return false;
    playChessSound('move');
    setPieces((prev) => {
      const moving = prev[sourceSquare];
      if (!moving) return prev;
      const next = { ...prev };
      delete next[sourceSquare];
      next[targetSquare] = moving;
      return next;
    });
    return true;
  };

  const handlePlaySuggestedMove = (uciOrSan: string) => {
    if (!validation.valid) return;
    try {
      const c = new Chess(currentFen);
      const m = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uciOrSan)
        ? c.move({
            from: uciOrSan.slice(0, 2),
            to: uciOrSan.slice(2, 4),
            promotion: uciOrSan[4],
          })
        : c.move(uciOrSan);
      if (!m) return;
      playChessSound(m.san.includes('x') ? 'capture' : 'move');
      setPieces(fenToPiecesMap(c.fen()));
      setTurn(c.turn());
    } catch {
      // ignore
    }
  };

  const handleLoadFen = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const c = new Chess(fenInput.trim());
      setPieces(fenToPiecesMap(c.fen()));
      setTurn(c.turn());
      const parts = c.fen().split(' ')[2] || '-';
      setCastling({
        K: parts.includes('K'),
        Q: parts.includes('Q'),
        k: parts.includes('k'),
        q: parts.includes('q'),
      });
    } catch {
      // ignore invalid FEN
    }
  };

  const runCoachPrompt = useCallback(
    async (userText: string) => {
      coachAbortRef.current?.abort();
      const controller = new AbortController();
      coachAbortRef.current = controller;

      const userMsgId = `u-${Date.now()}`;
      const assistantMsgId = `a-${Date.now() + 1}`;
      let legalMovesSan: string[] = [];
      if (validation.valid) {
        try {
          legalMovesSan = new Chess(currentFen).moves();
        } catch {
          legalMovesSan = [];
        }
      }

      const ctx: CoachContextPayload = {
        mode: 'sandbox',
        isEditor: true,
        fen: currentFen,
        turn,
        moveHistorySan: [],
        legalMovesSan,
        engineLines: engineLines.slice(0, 3).map((l) => ({
          multipv: l.multipv,
          evalDisplay: l.evalDisplay,
          pvSan: l.pvSan,
        })),
      };

      setCoachMessages((prev) => [
        ...prev.slice(-20),
        { id: userMsgId, role: 'user', content: userText, timestamp: Date.now() },
        {
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          fen: currentFen,
          timestamp: Date.now(),
        },
      ]);
      setIsCoachStreaming(true);

      const historyForApi = [
        ...coachMessages
          .slice(-8)
          .filter((m) => !m.content.startsWith('Coach unavailable:'))
          .map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: userText },
      ];

      const recordExec = (label: string) => {
        setCoachMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, actionsExecuted: [...(m.actionsExecuted ?? []), label] }
              : m,
          ),
        );
      };

      let workingPieces = { ...pieces };
      let workingTurn = turn;

      try {
        await streamCoachChat({
          context: ctx,
          messages: historyForApi,
          isAutoMoveFeedback: false,
          signal: controller.signal,
          onMeta: (meta) => {
            setCoachMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, model: meta.model } : m)),
            );
          },
          onToken: (token) => {
            setCoachMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + token } : m,
              ),
            );
          },
          onAction: (action: BoardAction) => {
            if (action.type === 'SET_PIECE' && /^[a-h][1-8]$/.test(action.square)) {
              const sq = action.square;
              const next = { ...workingPieces };
              if (!action.piece) {
                delete next[sq];
                recordExec(`Removed ${sq}`);
              } else {
                if (action.piece === 'wK' || action.piece === 'bK') {
                  for (const [k, v] of Object.entries(next)) {
                    if (v === action.piece) delete next[k];
                  }
                }
                next[sq] = action.piece as PieceCode;
                recordExec(`Placed ${action.piece} on ${sq}`);
              }
              workingPieces = next;
              setPieces(next);
              playChessSound('move');
            } else if (action.type === 'SET_TURN' && (action.turn === 'w' || action.turn === 'b')) {
              workingTurn = action.turn;
              setTurn(action.turn);
              recordExec(`Turn: ${action.turn === 'w' ? 'White' : 'Black'}`);
            } else if (action.type === 'CLEAR_BOARD') {
              workingPieces = {};
              setPieces({});
              recordExec('Cleared board');
            } else if (action.type === 'RESET_BOARD') {
              const startPieces = fenToPiecesMap(new Chess().fen());
              workingPieces = startPieces;
              workingTurn = 'w';
              setPieces(startPieces);
              setTurn('w');
              setCastling({ K: true, Q: true, k: true, q: true });
              recordExec('Board reset');
            } else if (action.type === 'FLIP_BOARD') {
              setOrientation((o) => (o === 'white' ? 'black' : 'white'));
              recordExec('Board flipped');
            } else if (action.type === 'LOAD_FEN' && action.fen) {
              try {
                const c = new Chess(action.fen);
                const nextPieces = fenToPiecesMap(c.fen());
                workingPieces = nextPieces;
                workingTurn = c.turn();
                setPieces(nextPieces);
                setTurn(c.turn());
                recordExec('Loaded FEN');
              } catch {
                // ignore
              }
            } else if (action.type === 'PLAY_MOVE' && action.move) {
              try {
                const fenNow = piecesMapToFen(workingPieces, workingTurn, castling);
                const c = new Chess(fenNow);
                const m = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(action.move)
                  ? c.move({
                      from: action.move.slice(0, 2),
                      to: action.move.slice(2, 4),
                      promotion: action.move[4],
                    })
                  : c.move(action.move);
                if (m) {
                  workingPieces = fenToPiecesMap(c.fen());
                  workingTurn = c.turn();
                  setPieces(workingPieces);
                  setTurn(workingTurn);
                  playChessSound(m.san.includes('x') ? 'capture' : 'move');
                  recordExec(`Played ${m.san}`);
                }
              } catch {
                // ignore
              }
            } else if (action.type === 'PLAY_MOVES' && Array.isArray(action.moves)) {
              try {
                const fenNow = piecesMapToFen(workingPieces, workingTurn, castling);
                const c = new Chess(fenNow);
                for (const mv of action.moves) {
                  const m = c.move(mv);
                  if (!m) break;
                  recordExec(`Played ${m.san}`);
                }
                workingPieces = fenToPiecesMap(c.fen());
                workingTurn = c.turn();
                setPieces(workingPieces);
                setTurn(workingTurn);
                playChessSound('move');
              } catch {
                // ignore
              }
            }
          },
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const msg = err instanceof Error ? err.message : 'Coach error';
          setCoachMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, content: `Coach unavailable: ${msg}` } : m,
            ),
          );
        }
      } finally {
        if (coachAbortRef.current === controller) {
          setIsCoachStreaming(false);
        }
      }
    },
    [castling, coachMessages, currentFen, engineLines, pieces, turn, validation.valid],
  );

  const arrows = useMemo(() => {
    if (!showSuggestingArrows || !validation.valid || !bestMoveUci || bestMoveUci.length < 4) {
      return [];
    }
    return [
      [bestMoveUci.slice(0, 2) as Square, bestMoveUci.slice(2, 4) as Square, 'rgba(129, 182, 76, 0.85)'] as [
        Square,
        Square,
        string,
      ],
    ];
  }, [bestMoveUci, showSuggestingArrows, validation.valid]);

  return (
    <div className="mx-auto max-w-[1440px] h-full grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* LEFT: Piece Palette + Custom Board + Turn Controls */}
      <section className="lg:col-span-7 flex flex-col justify-between gap-2 min-h-0">
        {/* Piece Selection Palette */}
        <div className="shrink-0 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] p-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {WHITE_PALETTE.map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => setTool(p.code)}
                title={p.label}
                className={`w-8 h-8 rounded flex items-center justify-center text-xl border transition ${
                  tool === p.code
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {p.glyph}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-[var(--border-subtle)]" />
            {BLACK_PALETTE.map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => setTool(p.code)}
                title={p.label}
                className={`w-8 h-8 rounded flex items-center justify-center text-xl border transition ${
                  tool === p.code
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {p.glyph}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTool('move')}
              title="Move / Drag pieces"
              className={`px-2 py-1 rounded text-xs font-semibold border inline-flex items-center gap-1 ${
                tool === 'move'
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)]'
              }`}
            >
              <MousePointer className="h-3.5 w-3.5" />
              <span>Move</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('erase')}
              title="Erase piece from square"
              className={`px-2 py-1 rounded text-xs font-semibold border inline-flex items-center gap-1 ${
                tool === 'erase'
                  ? 'border-rose-500 bg-rose-500/20 text-rose-400'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Erase</span>
            </button>
            <button
              type="button"
              onClick={() => setPieces({ e1: 'wK', e8: 'bK' })}
              title="Clear board (keep Kings)"
              className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPieces(fenToPiecesMap(new Chess().fen()));
                setTurn('w');
                setCastling({ K: true, Q: true, k: true, q: true });
              }}
              title="Reset to starting position"
              className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* EvalBar + Editor Board */}
        <div className="flex-1 min-h-0 flex items-center justify-center gap-2">
          <div className="h-full max-h-[500px] py-0.5">
            <EvalBar
              winPercentWhite={winPercentWhite}
              evalDisplay={evalDisplay}
              flipped={orientation === 'black'}
              isEvaluating={isEngineBusy}
            />
          </div>
          <div ref={boardWrapRef} className="flex-1 flex justify-center">
            <div
              className="overflow-hidden rounded border-2 border-[var(--border-subtle)]"
              style={{ width: boardWidth, height: boardWidth }}
            >
              <Chessboard
                id="board-editor"
                position={pieces}
                boardWidth={boardWidth}
                boardOrientation={orientation}
                arePiecesDraggable={true}
                onPieceDrop={handlePieceDrop}
                onSquareClick={handleSquareClick}
                customArrows={arrows}
                customDarkSquareStyle={{ backgroundColor: BOARD_THEMES[boardTheme].dark }}
                customLightSquareStyle={{ backgroundColor: BOARD_THEMES[boardTheme].light }}
                animationDuration={120}
              />
            </div>
          </div>
        </div>

        {/* Turn Selector + Best Move Banner + FEN Bar */}
        <div className="shrink-0 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] p-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Turn to move: White / Black */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Turn:</span>
              <div className="inline-flex rounded bg-[var(--bg-container-low)] border border-[var(--border-subtle)] p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setTurn('w')}
                  className={`px-2.5 py-1 rounded-sm text-xs font-semibold transition ${
                    turn === 'w'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  White to Move
                </button>
                <button
                  type="button"
                  onClick={() => setTurn('b')}
                  className={`px-2.5 py-1 rounded-sm text-xs font-semibold transition ${
                    turn === 'b'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Black to Move
                </button>
              </div>
            </div>

            {/* Best Move Result Pill */}
            <div className="flex items-center gap-2">
              {validation.valid ? (
                bestMoveSan ? (
                  <button
                    type="button"
                    onClick={() =>
                      runCoachPrompt(
                        `In this custom position (${turn === 'w' ? 'White' : 'Black'} to move), why is ${bestMoveSan} (${evalDisplay}) the best move?`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] text-xs font-semibold hover:opacity-90 transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      Best ({turn === 'w' ? 'White' : 'Black'}): {bestMoveSan} ({evalDisplay})
                    </span>
                  </button>
                ) : (
                  <span className="text-xs text-[var(--text-secondary)]">
                    {isEngineBusy ? 'Calculating best move...' : 'Game over'}
                  </span>
                )
              ) : (
                <span className="text-xs font-medium text-amber-400">{validation.reason}</span>
              )}

              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                className="p-1.5 rounded bg-[var(--bg-container-high)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                title="Flip board"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Compact FEN loader */}
          <form onSubmit={handleLoadFen} className="flex items-center gap-2">
            <input
              type="text"
              value={fenInput}
              onChange={(e) => setFenInput(e.target.value)}
              placeholder="Paste FEN..."
              className="flex-1 px-2.5 py-1 rounded bg-[var(--bg-container-highest)] border border-[var(--border-subtle)] font-mono text-[11px] text-[var(--text-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded bg-[var(--bg-container-high)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            >
              Load FEN
            </button>
          </form>
        </div>
      </section>

      {/* RIGHT: Coach Panel for Custom Position */}
      <div className="lg:col-span-5 flex flex-col min-h-[460px] lg:h-full lg:min-h-0">
        <AiCoachPanel
          messages={coachMessages}
          isStreaming={isCoachStreaming}
          onSendMessage={runCoachPrompt}
          onStopStream={() => {
            coachAbortRef.current?.abort();
            setIsCoachStreaming(false);
          }}
          onPlaySuggestedMove={handlePlaySuggestedMove}
          lastEvaluation={null}
          engineLines={engineLines}
          isEngineBusy={isEngineBusy}
          openingLabel={`Custom Position · ${turn === 'w' ? 'White' : 'Black'} to move`}
        />
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BookOpen,
  Bot,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  EyeOff,
  Flame,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import {
  analyzePosition,
  evaluateMove,
  fetchHealth,
  getEngineMove,
  reviewGame,
  streamCoachChat,
  type CoachContextPayload,
} from './services/api';
import {
  OPENING_LESSONS,
  lookupLessonProgress,
  recognizeOpeningByFen,
} from './data/openings';
import { ChessWorkspaceBoard, type BoardArrow } from './components/ChessWorkspaceBoard';
import { EvalBar } from './components/EvalBar';
import { AiCoachPanel } from './components/AiCoachPanel';
import { OpeningsAcademy } from './components/OpeningsAcademy';
import { PlayWithFriends } from './components/PlayWithFriends';
import { GameReviewPanel } from './components/GameReviewPanel';
import { CLASSIFICATION_META } from './components/ClassificationBadge';
import { playChessSound } from './utils/sounds';
import type {
  CoachMessage,
  EngineLine,
  GameReviewResult,
  OpeningLesson,
  PlayedMoveNode,
} from './types/chess';

type AppTab = 'academy' | 'studio' | 'vs-bot' | 'friends';
type StudioMode = 'learn' | 'practice' | 'sandbox' | 'review';

const START_FEN = new Chess().fen();

export default function App() {
  const initialRoomParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || undefined;
  }, []);

  const [activeTab, setActiveTab] = useState<AppTab>(initialRoomParam ? 'friends' : 'studio');
  const [studioMode, setStudioMode] = useState<StudioMode>('learn');

  // Health indicator
  const [health, setHealth] = useState<{ stockfishReady: boolean; aiReady: boolean }>({
    stockfishReady: false,
    aiReady: false,
  });

  // Active opening/gambit lesson (default to Queen's Gambit or Stafford for instant engagement)
  const [activeLesson, setActiveLesson] = useState<OpeningLesson | null>(OPENING_LESSONS[0]);
  const [masteredIds, setMasteredIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('chess_mastered_openings') || '[]');
    } catch {
      return [];
    }
  });

  // Move timeline state
  const [moves, setMoves] = useState<PlayedMoveNode[]>([]);
  const [viewPly, setViewPly] = useState<number>(0); // 0 = startpos, N = after Nth move
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [showBestArrow, setShowBestArrow] = useState(true);

  // Stockfish live analysis state
  const [engineLines, setEngineLines] = useState<EngineLine[]>([]);
  const [winPercentWhite, setWinPercentWhite] = useState<number>(52);
  const [evalDisplay, setEvalDisplay] = useState<string>('+0.20');
  const [isEngineBusy, setIsEngineBusy] = useState(false);

  // Vs Stockfish settings
  const [botSkill, setBotSkill] = useState<number>(6);
  const [botColor, setBotColor] = useState<'w' | 'b'>('b'); // Bot plays Black by default
  const [isBotThinking, setIsBotThinking] = useState(false);

  // Game Review state
  const [gameReview, setGameReview] = useState<GameReviewResult | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewPlayersLabel, setReviewPlayersLabel] = useState<string | undefined>(undefined);

  // AI Coach Chat state
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);
  const [isCoachStreaming, setIsCoachStreaming] = useState(false);
  const [autoExplain, setAutoExplain] = useState(true);
  const coachAbortRef = useRef<AbortController | null>(null);

  // Check health on startup
  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth({ stockfishReady: h.stockfish.ready, aiReady: h.ai.configured });
      })
      .catch(() => {});
  }, []);

  // Derived current position
  const visibleMoves = useMemo(() => moves.slice(0, viewPly), [moves, viewPly]);
  const currentFen = useMemo(
    () => (viewPly === 0 ? START_FEN : moves[viewPly - 1]?.fenAfter ?? START_FEN),
    [moves, viewPly],
  );
  const currentTurn: 'w' | 'b' = useMemo(() => new Chess(currentFen).turn(), [currentFen]);
  const lastVisibleMove = viewPly > 0 ? moves[viewPly - 1] : null;

  // Recognized opening by FEN (works even on custom moves / transpositions)
  const recognizedOpening = useMemo(() => recognizeOpeningByFen(currentFen), [currentFen]);

  // Book status for active lesson
  const lessonProgress = useMemo(() => {
    if (!activeLesson) return null;
    return lookupLessonProgress(
      activeLesson,
      visibleMoves.map((m) => m.san),
    );
  }, [activeLesson, visibleMoves]);

  // Analyze current position whenever viewPly changes (unless last move already populated lines or to refresh current lines)
  useEffect(() => {
    let cancelled = false;
    setIsEngineBusy(true);
    analyzePosition(currentFen, { depth: 14, multiPV: 3 })
      .then((analysis) => {
        if (cancelled) return;
        setEngineLines(analysis.lines);
        setWinPercentWhite(analysis.winPercentWhite);
        setEvalDisplay(analysis.evalDisplay);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsEngineBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentFen]);

  // Keyboard navigation Left/Right
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') setViewPly((p) => Math.max(0, p - 1));
      else if (e.key === 'ArrowRight') setViewPly((p) => Math.min(moves.length, p + 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moves.length]);

  const buildCoachContext = useCallback(
    (override?: {
      fen?: string;
      historySan?: string[];
      lastMoveNode?: PlayedMoveNode | null;
      lines?: EngineLine[];
    }): CoachContextPayload => {
      const fenToUse = override?.fen ?? currentFen;
      const historySan = override?.historySan ?? visibleMoves.map((m) => m.san);
      const lastNode = override?.lastMoveNode !== undefined ? override.lastMoveNode : lastVisibleMove;
      const lines = override?.lines ?? engineLines;
      const chessObj = new Chess(fenToUse);

      const rec = recognizeOpeningByFen(fenToUse);
      const bookProg = activeLesson ? lookupLessonProgress(activeLesson, historySan) : null;

      return {
        mode: activeTab === 'vs-bot' ? 'sandbox' : studioMode,
        fen: fenToUse,
        turn: chessObj.turn(),
        moveHistorySan: historySan,
        opening: activeLesson
          ? {
              eco: activeLesson.eco,
              name: activeLesson.name,
              category: activeLesson.category,
              description: activeLesson.summary,
              stepNote: bookProg?.currentNote ?? lastNode?.stepNote,
              isOnBook: bookProg?.isOnBook ?? false,
            }
          : rec
            ? {
                eco: rec.eco,
                name: rec.name,
                category: rec.category,
                stepNote: rec.note,
                isOnBook: true,
              }
            : undefined,
        lastMove: lastNode
          ? {
              san: lastNode.san,
              classification: lastNode.evaluation?.classification ?? (lastNode.isBook ? 'book' : undefined),
              evalBefore: lastNode.evaluation?.evalBefore,
              evalAfter: lastNode.evaluation?.evalAfter,
              winPercentLoss: lastNode.evaluation?.winPercentLoss,
              bestMoveSan: lastNode.evaluation?.bestMoveSan,
            }
          : undefined,
        engineLines: lines.slice(0, 3).map((l) => ({
          multipv: l.multipv,
          evalDisplay: l.evalDisplay,
          pvSan: l.pvSan,
        })),
      };
    },
    [activeLesson, activeTab, currentFen, engineLines, lastVisibleMove, studioMode, visibleMoves],
  );

  const runCoachPrompt = useCallback(
    async (
      userText: string,
      opts?: { silentUserBubble?: boolean; contextOverride?: CoachContextPayload },
    ) => {
      coachAbortRef.current?.abort();
      const controller = new AbortController();
      coachAbortRef.current = controller;

      const userMsgId = `u-${Date.now()}`;
      const assistantMsgId = `a-${Date.now() + 1}`;
      const ctx = opts?.contextOverride ?? buildCoachContext();

      setCoachMessages((prev) => {
        const next = [...prev];
        if (!opts?.silentUserBubble) {
          next.push({
            id: userMsgId,
            role: 'user',
            content: userText,
            timestamp: Date.now(),
          });
        }
        next.push({
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          fen: ctx.fen,
          moveSan: ctx.lastMove?.san,
          timestamp: Date.now(),
        });
        return next.slice(-24);
      });

      setIsCoachStreaming(true);

      const historyForApi = [
        ...coachMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: userText },
      ];

      try {
        await streamCoachChat({
          context: ctx,
          messages: historyForApi,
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
          onDone: (meta) => {
            setCoachMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, model: meta.model } : m)),
            );
          },
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const msg = err instanceof Error ? err.message : 'AI Coach error';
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
    [buildCoachContext, coachMessages],
  );

  // Play a move in Studio / Vs Bot (evaluates with Stockfish and optionally triggers AI Coach)
  const playMoveInWorkspace = useCallback(
    async (
      moveInput: { from: string; to: string; promotion?: string } | string,
      opts?: { skipBotReply?: boolean; suppressAutoCoach?: boolean },
    ): Promise<boolean> => {
      const baseMoves = moves.slice(0, viewPly);
      const baseFen = viewPly === 0 ? START_FEN : baseMoves[baseMoves.length - 1].fenAfter;
      const probe = new Chess(baseFen);

      let played;
      try {
        if (typeof moveInput === 'string') {
          played = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(moveInput)
            ? probe.move({
                from: moveInput.slice(0, 2),
                to: moveInput.slice(2, 4),
                promotion: moveInput[4],
              })
            : probe.move(moveInput);
        } else {
          played = probe.move({
            from: moveInput.from,
            to: moveInput.to,
            promotion: moveInput.promotion ?? 'q',
          });
        }
      } catch {
        return false;
      }

      if (!played) return false;

      const fenAfter = probe.fen();
      const uci = `${played.from}${played.to}${played.promotion ?? ''}`;
      const newHistorySan = [...baseMoves.map((m) => m.san), played.san];

      // Determine if this move matches the active opening/gambit book
      const bookLookup = activeLesson ? lookupLessonProgress(activeLesson, newHistorySan) : null;
      const isBook = Boolean(bookLookup?.isOnBook);
      const stepNote = bookLookup?.currentNote;

      // Sound feedback
      if (probe.isGameOver()) playChessSound('gameover');
      else if (played.san.includes('+') || played.san.includes('#')) playChessSound('check');
      else if (played.san.includes('x')) playChessSound('capture');
      else if (played.san.startsWith('O-O')) playChessSound('castle');
      else playChessSound('move');

      const newNode: PlayedMoveNode = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ply: baseMoves.length + 1,
        moveNumber: Math.ceil((baseMoves.length + 1) / 2),
        color: played.color,
        san: played.san,
        uci,
        from: played.from,
        to: played.to,
        fenBefore: baseFen,
        fenAfter,
        isBook,
        stepNote,
      };

      const nextMoves = [...baseMoves, newNode];
      setMoves(nextMoves);
      setViewPly(nextMoves.length);
      setGameReview(null);

      // Mark lesson mastered if user completed a book line in Practice mode
      if (
        studioMode === 'practice' &&
        activeLesson &&
        bookLookup?.isOnBook &&
        bookLookup.nextBookMoves.length === 0 &&
        !masteredIds.includes(activeLesson.id)
      ) {
        const nextMastered = [...masteredIds, activeLesson.id];
        setMasteredIds(nextMastered);
        localStorage.setItem('chess_mastered_openings', JSON.stringify(nextMastered));
      }

      // Evaluate move with official Stockfish 19
      setIsEngineBusy(true);
      let evalResult = undefined;
      try {
        const res = await evaluateMove(baseFen, uci, { depth: 14, isBook });
        evalResult = res.evaluation;
        if (evalResult.classification === 'blunder') {
          playChessSound('blunder');
        }
        setMoves((curr) =>
          curr.map((item) =>
            item.id === newNode.id ? { ...item, evaluation: res.evaluation } : item,
          ),
        );
        setWinPercentWhite(res.evaluation.winPercentAfter);
        setEvalDisplay(res.evaluation.evalAfter);
      } catch {
        // ignore transient engine error
      } finally {
        setIsEngineBusy(false);
      }

      const enrichedNode: PlayedMoveNode = { ...newNode, evaluation: evalResult };

      // Auto-explain move with Gemini AI Coach
      if (autoExplain && !opts?.suppressAutoCoach) {
        const afterAnalysis = await analyzePosition(fenAfter, { depth: 12, multiPV: 3 }).catch(
          () => null,
        );
        const ctx = buildCoachContext({
          fen: fenAfter,
          historySan: newHistorySan,
          lastMoveNode: enrichedNode,
          lines: afterAnalysis?.lines ?? engineLines,
        });
        const prompt = isBook && stepNote
          ? `Explain the theory move ${played.san} in this opening/gambit step in 2-3 concise sentences.`
          : evalResult
            ? `I just played the custom move ${played.san} (classified as ${evalResult.classification}, eval ${evalResult.evalBefore} -> ${evalResult.evalAfter}; Stockfish's best was ${evalResult.bestMoveSan}). Briefly evaluate my move and explain the key idea.`
            : `Explain the move ${played.san} in this position.`;

        runCoachPrompt(prompt, { silentUserBubble: true, contextOverride: ctx });
      }

      // Practice Mode: auto-play opponent's book reply if still on book!
      if (
        activeTab === 'studio' &&
        studioMode === 'practice' &&
        activeLesson &&
        !opts?.skipBotReply &&
        bookLookup?.isOnBook &&
        bookLookup.nextBookMoves.length > 0 &&
        probe.turn() !== activeLesson.color
      ) {
        const opponentPick =
          bookLookup.nextBookMoves.find((n) => n.tag === 'mainline') ?? bookLookup.nextBookMoves[0];
        setTimeout(() => {
          playMoveInWorkspace(opponentPick.san, { skipBotReply: true, suppressAutoCoach: true });
        }, 380);
      }

      // Vs Stockfish Mode: trigger Stockfish reply if it's the bot's turn
      if (
        activeTab === 'vs-bot' &&
        !opts?.skipBotReply &&
        !probe.isGameOver() &&
        probe.turn() === botColor
      ) {
        setIsBotThinking(true);
        try {
          const botReply = await getEngineMove(fenAfter, { skillLevel: botSkill, movetimeMs: 450 });
          await playMoveInWorkspace(botReply.moveUci, {
            skipBotReply: true,
            suppressAutoCoach: true,
          });
        } catch {
          // ignore
        } finally {
          setIsBotThinking(false);
        }
      }

      return true;
    },
    [
      activeLesson,
      activeTab,
      autoExplain,
      botColor,
      botSkill,
      buildCoachContext,
      engineLines,
      masteredIds,
      moves,
      runCoachPrompt,
      studioMode,
      viewPly,
    ],
  );

  // Start an opening/gambit lesson from Academy
  const handleStartLesson = (lesson: OpeningLesson, mode: 'learn' | 'practice') => {
    setActiveLesson(lesson);
    setStudioMode(mode);
    setActiveTab('studio');
    setMoves([]);
    setViewPly(0);
    setGameReview(null);
    setOrientation(lesson.color === 'w' ? 'white' : 'black');
    setCoachMessages([
      {
        id: `intro-${Date.now()}`,
        role: 'assistant',
        content: `**${lesson.name} (${lesson.eco})**\n\n${lesson.summary}\n\n**Key Ideas:**\n${lesson.keyIdeas
          .map((k) => `• ${k}`)
          .join('\n')}\n\n${
          mode === 'learn'
            ? 'Click any **Book Move** chip below the board (or drag pieces yourself) to walk through each step!'
            : `Play as **${lesson.color === 'w' ? 'White' : 'Black'}**! Make the opening moves on the board—or try a custom deviation anytime.`
        }`,
        timestamp: Date.now(),
      },
    ]);

    // If Practice mode as Black, play White's first book move automatically
    if (mode === 'practice' && lesson.color === 'b' && lesson.tree.length > 0) {
      const firstWhite = lesson.tree.find((n) => n.tag === 'mainline') ?? lesson.tree[0];
      setTimeout(() => {
        playMoveInWorkspace(firstWhite.san, { skipBotReply: true, suppressAutoCoach: true });
      }, 350);
    }
  };

  const resetBoard = (keepLesson = true) => {
    setMoves([]);
    setViewPly(0);
    setGameReview(null);
    if (!keepLesson) setActiveLesson(null);
    if (activeTab === 'vs-bot' && botColor === 'w') {
      setIsBotThinking(true);
      getEngineMove(START_FEN, { skillLevel: botSkill, movetimeMs: 400 })
        .then((res) => playMoveInWorkspace(res.moveUci, { skipBotReply: true, suppressAutoCoach: true }))
        .finally(() => setIsBotThinking(false));
    }
  };

  const handleRunGameReview = async (overrideMoves?: string[], label?: string) => {
    const targetMoves = overrideMoves ?? moves.map((m) => m.san);
    if (targetMoves.length === 0) return;

    setIsReviewing(true);
    setReviewPlayersLabel(label);
    try {
      const result = await reviewGame(targetMoves, 12);
      setGameReview(result);
      // Hydrate move nodes if loaded from multiplayer
      const reconstructed: PlayedMoveNode[] = result.moves.map((m) => ({
        id: `rev-${m.ply}`,
        ply: m.ply,
        moveNumber: m.moveNumber,
        color: m.color,
        san: m.moveSan,
        uci: m.moveUci,
        from: m.from,
        to: m.to,
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        evaluation: m,
        isBook: m.classification === 'book',
      }));
      setMoves(reconstructed);
      setViewPly(reconstructed.length);
    } catch {
      // ignore
    } finally {
      setIsReviewing(false);
    }
  };

  const handleReviewMultiplayerGame = (movesSan: string[], playersLabel: string) => {
    setActiveLesson(null);
    setStudioMode('review');
    setActiveTab('studio');
    setCoachMessages([]);
    handleRunGameReview(movesSan, playersLabel);
  };

  // Board arrows: show Stockfish best move for current position + best move if last move was weak
  const boardArrows = useMemo<BoardArrow[]>(() => {
    if (!showBestArrow) return [];
    const arrows: BoardArrow[] = [];

    if (
      lastVisibleMove?.evaluation &&
      ['inaccuracy', 'mistake', 'blunder'].includes(lastVisibleMove.evaluation.classification) &&
      lastVisibleMove.evaluation.bestMoveFrom &&
      lastVisibleMove.evaluation.bestMoveTo
    ) {
      // Only show "best was X" on the previous board if viewing before, or show current position's #1 Stockfish suggestion
    }

    const topMove = engineLines[0]?.pvUci[0];
    if (topMove && topMove.length >= 4) {
      arrows.push({
        from: topMove.slice(0, 2),
        to: topMove.slice(2, 4),
        color: 'rgba(16, 185, 129, 0.72)',
      });
    }

    // In Learn mode, also highlight the mainline book move in amber
    if (studioMode === 'learn' && lessonProgress?.isOnBook && lessonProgress.nextBookMoves[0]) {
      const probe = new Chess(currentFen);
      try {
        const m = probe.move(lessonProgress.nextBookMoves[0].san);
        if (m && `${m.from}${m.to}` !== topMove?.slice(0, 4)) {
          arrows.push({
            from: m.from,
            to: m.to,
            color: 'rgba(245, 158, 11, 0.75)',
          });
        }
      } catch {
        // ignore
      }
    }

    return arrows;
  }, [currentFen, engineLines, lastVisibleMove, lessonProgress, showBestArrow, studioMode]);

  const currentOpeningHeader = activeLesson
    ? `${activeLesson.eco} • ${activeLesson.name}`
    : recognizedOpening
      ? `${recognizedOpening.eco} • ${recognizedOpening.name}`
      : 'Custom Analysis';

  return (
    <div className="min-h-screen flex flex-col bg-[#161512] text-[#e7e5e4]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-stone-800/90 bg-[#1b1916]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-amber-500 text-stone-950 font-black text-lg shadow-lg">
              ♞
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-stone-100">
                Grandmaster Studio
              </h1>
              <div className="flex items-center gap-2 text-[10px] text-stone-400">
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      health.stockfishReady ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  Stockfish 19
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      health.aiReady ? 'bg-emerald-400' : 'bg-rose-400'
                    }`}
                  />
                  Gemini AI Coach
                </span>
              </div>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-stone-800 bg-[#141310] p-1">
            {(
              [
                { id: 'academy', label: 'Openings & Gambits', icon: Flame },
                { id: 'studio', label: 'Practice & AI Studio', icon: GraduationCap },
                { id: 'vs-bot', label: 'Play vs Stockfish', icon: Swords },
                { id: 'friends', label: 'Play with Friends', icon: Users },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-stone-400 hover:bg-stone-800/80 hover:text-stone-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1560px] flex-1 p-4">
        {activeTab === 'academy' && (
          <OpeningsAcademy
            selectedLessonId={activeLesson?.id ?? null}
            masteredIds={masteredIds}
            onStartLesson={handleStartLesson}
          />
        )}

        {activeTab === 'friends' && (
          <PlayWithFriends
            initialRoomCode={initialRoomParam}
            onReviewGame={handleReviewMultiplayerGame}
          />
        )}

        {(activeTab === 'studio' || activeTab === 'vs-bot') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT: Board + Eval Bar + Theory Step Controls */}
            <div className="lg:col-span-5 xl:col-span-5 flex flex-col gap-3">
              {/* Studio Mode Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-[#1e1c18] px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="h-4 w-4 text-amber-400 shrink-0" />
                  <span className="truncate text-xs font-semibold text-stone-100">
                    {activeTab === 'vs-bot' ? 'Play vs Stockfish 19' : currentOpeningHeader}
                  </span>
                </div>

                {activeTab === 'studio' ? (
                  <div className="flex gap-1">
                    {(
                      [
                        { id: 'learn', label: 'Learn' },
                        { id: 'practice', label: 'Practice' },
                        { id: 'sandbox', label: 'Free Moves' },
                        { id: 'review', label: 'Review' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setStudioMode(m.id)}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          studioMode === m.id
                            ? 'bg-amber-600 text-white'
                            : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                    <select
                      value={botSkill}
                      onChange={(e) => setBotSkill(Number(e.target.value))}
                      className="rounded-md border border-stone-700 bg-stone-900 px-2 py-1 text-xs text-stone-200"
                    >
                      <option value={1}>Skill 1 (~600)</option>
                      <option value={4}>Skill 4 (~1000)</option>
                      <option value={8}>Skill 8 (~1450)</option>
                      <option value={12}>Skill 12 (~1900)</option>
                      <option value={16}>Skill 16 (~2350)</option>
                      <option value={20}>Skill 20 (Max GM)</option>
                    </select>
                    <button
                      onClick={() => {
                        const nextBotColor = botColor === 'b' ? 'w' : 'b';
                        setBotColor(nextBotColor);
                        setOrientation(nextBotColor === 'b' ? 'white' : 'black');
                        setMoves([]);
                        setViewPly(0);
                      }}
                      className="rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] text-stone-300 hover:bg-stone-700"
                    >
                      Play {botColor === 'b' ? 'Black' : 'White'}
                    </button>
                  </div>
                )}
              </div>

              {/* Eval Bar + Board */}
              <div className="flex items-stretch gap-2.5">
                <div className="py-0.5">
                  <EvalBar
                    winPercentWhite={winPercentWhite}
                    evalDisplay={evalDisplay}
                    flipped={orientation === 'black'}
                    isEvaluating={isEngineBusy || isBotThinking}
                  />
                </div>
                <div className="flex-1">
                  <ChessWorkspaceBoard
                    fen={currentFen}
                    orientation={orientation}
                    interactive={
                      activeTab === 'vs-bot'
                        ? !isBotThinking && currentTurn !== botColor
                        : true
                    }
                    allowedTurn={
                      activeTab === 'vs-bot'
                        ? botColor === 'b'
                          ? 'w'
                          : 'b'
                        : 'both'
                    }
                    lastMove={
                      lastVisibleMove
                        ? {
                            from: lastVisibleMove.from,
                            to: lastVisibleMove.to,
                            classification: lastVisibleMove.evaluation?.classification,
                          }
                        : null
                    }
                    arrows={boardArrows}
                    onMove={(from, to, promotion) =>
                      playMoveInWorkspace({ from, to, promotion })
                    }
                  />
                </div>
              </div>

              {/* Playback & Utility Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-[#1e1c18] px-3 py-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setViewPly(0)}
                    disabled={viewPly === 0}
                    className="rounded-md p-1.5 text-stone-300 hover:bg-stone-800 disabled:opacity-30"
                    title="Start position"
                  >
                    <ChevronFirst className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setViewPly((p) => Math.max(0, p - 1))}
                    disabled={viewPly === 0}
                    className="rounded-md p-1.5 text-stone-300 hover:bg-stone-800 disabled:opacity-30"
                    title="Previous move (Left Arrow)"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setViewPly((p) => Math.min(moves.length, p + 1))}
                    disabled={viewPly >= moves.length}
                    className="rounded-md p-1.5 text-stone-300 hover:bg-stone-800 disabled:opacity-30"
                    title="Next move (Right Arrow)"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setViewPly(moves.length)}
                    disabled={viewPly >= moves.length}
                    className="rounded-md p-1.5 text-stone-300 hover:bg-stone-800 disabled:opacity-30"
                    title="Latest move"
                  >
                    <ChevronLast className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setShowBestArrow((s) => !s)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      showBestArrow
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-stone-700 bg-stone-800 text-stone-400'
                    }`}
                    title="Toggle Stockfish best-move arrow"
                  >
                    {showBestArrow ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    Arrows
                  </button>
                  <button
                    onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] text-stone-300 hover:bg-stone-700"
                    title="Flip board"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Flip
                  </button>
                  <button
                    onClick={() => resetBoard(true)}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] text-stone-300 hover:bg-stone-700"
                    title="Restart line"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                </div>
              </div>

              {/* Opening / Gambit Step Guide */}
              {activeTab === 'studio' && activeLesson && studioMode !== 'review' && (
                <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      {lessonProgress?.isOnBook ? 'Theory Step' : 'Custom Deviation'}
                    </span>
                    <button
                      onClick={() => setActiveTab('academy')}
                      className="text-[11px] text-stone-400 hover:text-emerald-300"
                    >
                      Switch Opening / Gambit →
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-stone-300">
                    {lessonProgress?.currentNote ||
                      (lessonProgress?.isOnBook
                        ? activeLesson.summary
                        : 'You stepped outside the curated book line! Stockfish & your AI Coach are now evaluating your custom variation.')}
                  </p>

                  {lessonProgress?.isOnBook && lessonProgress.nextBookMoves.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                        Next Book Continuations (click to play):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {lessonProgress.nextBookMoves.map((node) => (
                          <button
                            key={node.san}
                            onClick={() => playMoveInWorkspace(node.san)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                              node.tag === 'trap' || node.tag === 'refutation'
                                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                                : node.tag === 'sideline'
                                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            }`}
                          >
                            <span>{node.san}</span>
                            {node.tag && (
                              <span className="font-sans text-[10px] opacity-80">({node.tag})</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* MIDDLE: Move List + Traps / Game Review */}
            <div className="lg:col-span-3 xl:col-span-3 flex flex-col gap-3">
              {/* Move History Box */}
              <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-3.5 flex flex-col max-h-[340px]">
                <div className="flex items-center justify-between border-b border-stone-800 pb-2 mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                    Move History
                  </h3>
                  <button
                    onClick={() => {
                      const pgnText = moves
                        .reduce<string[]>((acc, m, idx) => {
                          if (idx % 2 === 0) acc.push(`${m.moveNumber}. ${m.san}`);
                          else acc[acc.length - 1] += ` ${m.san}`;
                          return acc;
                        }, [])
                        .join(' ');
                      navigator.clipboard.writeText(pgnText || '');
                    }}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300"
                  >
                    Copy PGN
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1 font-mono text-xs">
                  {moves.length === 0 ? (
                    <p className="font-sans text-xs text-stone-500 py-4 text-center">
                      Play a move on the board or pick a theory continuation.
                    </p>
                  ) : (
                    Array.from({ length: Math.ceil(moves.length / 2) }).map((_, rowIdx) => {
                      const wMove = moves[rowIdx * 2];
                      const bMove = moves[rowIdx * 2 + 1];
                      return (
                        <div key={rowIdx} className="grid grid-cols-12 items-center gap-1">
                          <span className="col-span-2 text-stone-500">{rowIdx + 1}.</span>
                          {wMove && (
                            <button
                              onClick={() => setViewPly(wMove.ply)}
                              className={`col-span-5 flex items-center justify-between rounded px-1.5 py-1 text-left transition ${
                                viewPly === wMove.ply
                                  ? 'bg-emerald-600/30 text-white border border-emerald-500/50'
                                  : 'hover:bg-stone-800 text-stone-200'
                              }`}
                            >
                              <span>{wMove.san}</span>
                              {wMove.evaluation && (
                                <span
                                  className={`text-[10px] font-bold ${
                                    CLASSIFICATION_META[wMove.evaluation.classification].textClass
                                  }`}
                                >
                                  {CLASSIFICATION_META[wMove.evaluation.classification].symbol}
                                </span>
                              )}
                            </button>
                          )}
                          {bMove ? (
                            <button
                              onClick={() => setViewPly(bMove.ply)}
                              className={`col-span-5 flex items-center justify-between rounded px-1.5 py-1 text-left transition ${
                                viewPly === bMove.ply
                                  ? 'bg-emerald-600/30 text-white border border-emerald-500/50'
                                  : 'hover:bg-stone-800 text-stone-300'
                              }`}
                            >
                              <span>{bMove.san}</span>
                              {bMove.evaluation && (
                                <span
                                  className={`text-[10px] font-bold ${
                                    CLASSIFICATION_META[bMove.evaluation.classification].textClass
                                  }`}
                                >
                                  {CLASSIFICATION_META[bMove.evaluation.classification].symbol}
                                </span>
                              )}
                            </button>
                          ) : (
                            <span className="col-span-5" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Game Review Panel OR Opening Key Ideas & Traps */}
              {studioMode === 'review' || gameReview ? (
                <GameReviewPanel
                  review={gameReview}
                  isReviewing={isReviewing}
                  playersLabel={reviewPlayersLabel}
                  activePly={viewPly}
                  onSelectPly={(ply) => setViewPly(ply)}
                  onStartReview={() => handleRunGameReview()}
                  hasMoves={moves.length > 0}
                />
              ) : activeLesson ? (
                <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-3.5 space-y-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Key Ideas
                    </h4>
                    <ul className="space-y-1 text-xs text-stone-300 list-disc pl-4">
                      {activeLesson.keyIdeas.map((idea, i) => (
                        <li key={i}>{idea}</li>
                      ))}
                    </ul>
                  </div>
                  {activeLesson.trapsToKnow.length > 0 && (
                    <div className="border-t border-stone-800 pt-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-rose-400 mb-1.5 flex items-center gap-1.5">
                        <Bot className="h-3.5 w-3.5" />
                        Traps & Refutations
                      </h4>
                      <ul className="space-y-1.5 text-xs text-stone-300">
                        {activeLesson.trapsToKnow.map((trap, i) => (
                          <li key={i} className="rounded bg-rose-500/10 border border-rose-500/20 px-2 py-1.5">
                            {trap}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <GameReviewPanel
                  review={gameReview}
                  isReviewing={isReviewing}
                  activePly={viewPly}
                  onSelectPly={(ply) => setViewPly(ply)}
                  onStartReview={() => handleRunGameReview()}
                  hasMoves={moves.length > 0}
                />
              )}
            </div>

            {/* RIGHT: Persistent AI Coach Chat */}
            <div className="lg:col-span-4 xl:col-span-4 lg:h-[calc(100vh-105px)] lg:sticky lg:top-[72px]">
              <AiCoachPanel
                messages={coachMessages}
                isStreaming={isCoachStreaming}
                autoExplain={autoExplain}
                onToggleAutoExplain={setAutoExplain}
                onSendMessage={(text) => runCoachPrompt(text)}
                onStopStream={() => {
                  coachAbortRef.current?.abort();
                  setIsCoachStreaming(false);
                }}
                onPlaySuggestedMove={(uciOrSan) => {
                  playMoveInWorkspace(uciOrSan);
                }}
                lastEvaluation={lastVisibleMove?.evaluation ?? null}
                engineLines={engineLines}
                isEngineBusy={isEngineBusy}
                openingLabel={currentOpeningHeader}
                isOnBook={activeLesson ? lessonProgress?.isOnBook : Boolean(recognizedOpening)}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

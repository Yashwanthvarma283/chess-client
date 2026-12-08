import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowUpDown,
  Bookmark,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Eye,
  EyeOff,
  GraduationCap,
  Moon,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Swords,
  Users,
  Zap,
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
import { ChessWorkspaceBoard, type BoardArrow, type BoardTheme } from './components/ChessWorkspaceBoard';
import { EvalBar } from './components/EvalBar';
import { AiCoachPanel } from './components/AiCoachPanel';
import { OpeningsAcademy } from './components/OpeningsAcademy';
import { MyRepertoire, type RepertoireStats } from './components/MyRepertoire';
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

type NavTab = 'hub' | 'openings' | 'gambits' | 'repertoire' | 'vs-bot' | 'friends';
type StudySubMode = 'learn' | 'practice' | 'sandbox' | 'review';

const START_FEN = new Chess().fen();

export default function App() {
  const initialRoomParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || undefined;
  }, []);

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('gambitai_theme');
    return saved ? saved === 'dark' : true;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('gambitai_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const [activeTab, setActiveTab] = useState<NavTab>(initialRoomParam ? 'friends' : 'openings');
  const [studyMode, setStudyMode] = useState<StudySubMode>('practice');
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(() => {
    const saved = localStorage.getItem('gambitai_board_theme') as BoardTheme | null;
    return saved && ['green', 'wood', 'slate'].includes(saved) ? saved : 'green';
  });

  useEffect(() => {
    localStorage.setItem('gambitai_board_theme', boardTheme);
  }, [boardTheme]);

  // Health indicator
  const [health, setHealth] = useState<{ stockfishReady: boolean; aiReady: boolean }>({
    stockfishReady: false,
    aiReady: false,
  });

  // Active opening/gambit lesson
  const defaultOpening = OPENING_LESSONS.find((l) => l.id === 'italian-game') ?? OPENING_LESSONS[0];
  const defaultGambit = OPENING_LESSONS.find((l) => l.id === 'evans-gambit') ?? OPENING_LESSONS[0];
  const [activeLesson, setActiveLesson] = useState<OpeningLesson | null>(defaultOpening);
  const [robotAutoMove, setRobotAutoMove] = useState<boolean>(true);

  const [repertoireStats, setRepertoireStats] = useState<RepertoireStats>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('gambitai_stats') || '{}');
      return {
        masteredIds: Array.isArray(parsed.masteredIds) ? parsed.masteredIds : [],
        sessionsCount: Number(parsed.sessionsCount) || 1,
        movesReviewed: Number(parsed.movesReviewed) || 0,
        lineAccuracy: parsed.lineAccuracy || {},
      };
    } catch {
      return { masteredIds: [], sessionsCount: 1, movesReviewed: 0, lineAccuracy: {} };
    }
  });

  const saveStats = useCallback((updater: (prev: RepertoireStats) => RepertoireStats) => {
    setRepertoireStats((prev) => {
      const next = updater(prev);
      localStorage.setItem('gambitai_stats', JSON.stringify(next));
      return next;
    });
  }, []);

  // Move timeline state
  const [moves, setMoves] = useState<PlayedMoveNode[]>([]);
  const [viewPly, setViewPly] = useState<number>(0);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [showBestArrow, setShowBestArrow] = useState(true);

  // Stockfish live analysis state
  const [engineLines, setEngineLines] = useState<EngineLine[]>([]);
  const [winPercentWhite, setWinPercentWhite] = useState<number>(52);
  const [evalDisplay, setEvalDisplay] = useState<string>('+0.2');
  const [isEngineBusy, setIsEngineBusy] = useState(false);

  // Vs Stockfish settings
  const [botSkill, setBotSkill] = useState<number>(6);
  const [botColor, setBotColor] = useState<'w' | 'b'>('b');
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

  useEffect(() => {
    fetchHealth()
      .then((h) => setHealth({ stockfishReady: h.stockfish.ready, aiReady: h.ai.configured }))
      .catch(() => {});
  }, []);

  const visibleMoves = useMemo(() => moves.slice(0, viewPly), [moves, viewPly]);
  const currentFen = useMemo(
    () => (viewPly === 0 ? START_FEN : moves[viewPly - 1]?.fenAfter ?? START_FEN),
    [moves, viewPly],
  );
  const currentTurn: 'w' | 'b' = useMemo(() => new Chess(currentFen).turn(), [currentFen]);
  const lastVisibleMove = viewPly > 0 ? moves[viewPly - 1] : null;
  const recognizedOpening = useMemo(() => recognizeOpeningByFen(currentFen), [currentFen]);

  const lessonProgress = useMemo(() => {
    if (!activeLesson) return null;
    return lookupLessonProgress(
      activeLesson,
      visibleMoves.map((m) => m.san),
    );
  }, [activeLesson, visibleMoves]);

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
      const lastNode = override?.lastMoveNode !== undefined ? override?.lastMoveNode : lastVisibleMove;
      const lines = override?.lines ?? engineLines;
      const chessObj = new Chess(fenToUse);
      const rec = recognizeOpeningByFen(fenToUse);
      const bookProg = activeLesson ? lookupLessonProgress(activeLesson, historySan) : null;

      return {
        mode: activeTab === 'vs-bot' ? 'sandbox' : studyMode,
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
    [activeLesson, activeTab, currentFen, engineLines, lastVisibleMove, studyMode, visibleMoves],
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
      const bookLookup = activeLesson ? lookupLessonProgress(activeLesson, newHistorySan) : null;
      const isBook = Boolean(bookLookup?.isOnBook);
      const stepNote = bookLookup?.currentNote;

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

      // Update repertoire mastery & stats
      saveStats((prev) => {
        const nextMastered =
          activeLesson &&
          bookLookup?.isOnBook &&
          bookLookup.nextBookMoves.length === 0 &&
          !prev.masteredIds.includes(activeLesson.id)
            ? [...prev.masteredIds, activeLesson.id]
            : prev.masteredIds;

        const nextAcc = { ...prev.lineAccuracy };
        if (activeLesson && bookLookup?.isOnBook) {
          nextAcc[activeLesson.id] = Math.max(
            nextAcc[activeLesson.id] ?? 0,
            bookLookup.nextBookMoves.length === 0 ? 100 : Math.min(90, 55 + newHistorySan.length * 6),
          );
        }
        return {
          ...prev,
          masteredIds: nextMastered,
          movesReviewed: prev.movesReviewed + 1,
          lineAccuracy: nextAcc,
        };
      });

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
        // ignore
      } finally {
        setIsEngineBusy(false);
      }

      const enrichedNode: PlayedMoveNode = { ...newNode, evaluation: evalResult };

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
        const prompt =
          isBook && stepNote
            ? `Explain the theory move ${played.san} in this opening/gambit step in 2-3 concise sentences.`
            : evalResult
              ? `I just played the custom move ${played.san} (classified as ${evalResult.classification}, eval ${evalResult.evalBefore} -> ${evalResult.evalAfter}; Stockfish's best was ${evalResult.bestMoveSan}). Briefly evaluate my move and explain the key idea.`
              : `Explain the move ${played.san} in this position.`;

        runCoachPrompt(prompt, { silentUserBubble: true, contextOverride: ctx });
      }

      // Auto-move opponent book reply when Robot Auto-Move is ON in Openings/Gambits study
      if (
        (activeTab === 'openings' || activeTab === 'gambits') &&
        studyMode === 'practice' &&
        robotAutoMove &&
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

      // Vs Stockfish Mode: trigger Stockfish reply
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
      moves,
      robotAutoMove,
      runCoachPrompt,
      saveStats,
      studyMode,
      viewPly,
    ],
  );

  const handleStartLesson = (lesson: OpeningLesson, mode: 'learn' | 'practice') => {
    setActiveLesson(lesson);
    setStudyMode(mode);
    setActiveTab(lesson.category === 'gambit' ? 'gambits' : 'openings');
    setMoves([]);
    setViewPly(0);
    setGameReview(null);
    setOrientation(lesson.color === 'w' ? 'white' : 'black');
    if (lesson.category === 'gambit') setBoardTheme('wood');
    saveStats((prev) => ({ ...prev, sessionsCount: prev.sessionsCount + 1 }));

    setCoachMessages([
      {
        id: `intro-${Date.now()}`,
        role: 'assistant',
        content: `${lesson.name} (${lesson.eco})\n\n${lesson.summary}\n\nKey Ideas:\n${lesson.keyIdeas
          .map((k) => `• ${k}`)
          .join('\n')}\n\n${
          mode === 'learn'
            ? 'Click Next Best Move or any book continuation chip to step through the line—or make your own custom move anytime!'
            : `Play as ${lesson.color === 'w' ? 'White' : 'Black'}! Make the moves on the board or test custom deviations with Stockfish.`
        }`,
        timestamp: Date.now(),
      },
    ]);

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

  const handleNextBestMove = () => {
    if (lessonProgress?.isOnBook && lessonProgress.nextBookMoves[0]) {
      playMoveInWorkspace(lessonProgress.nextBookMoves[0].san);
      return;
    }
    const topUci = engineLines[0]?.pvUci[0];
    if (topUci) {
      playMoveInWorkspace(topUci);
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
    setStudyMode('review');
    setActiveTab('openings');
    setCoachMessages([]);
    handleRunGameReview(movesSan, playersLabel);
  };

  const boardArrows = useMemo<BoardArrow[]>(() => {
    if (!showBestArrow) return [];
    const arrows: BoardArrow[] = [];
    const topMove = engineLines[0]?.pvUci[0];
    if (topMove && topMove.length >= 4) {
      arrows.push({
        from: topMove.slice(0, 2),
        to: topMove.slice(2, 4),
        color: 'rgba(129, 182, 76, 0.78)',
      });
    }
    if (studyMode === 'learn' && lessonProgress?.isOnBook && lessonProgress.nextBookMoves[0]) {
      const probe = new Chess(currentFen);
      try {
        const m = probe.move(lessonProgress.nextBookMoves[0].san);
        if (m && `${m.from}${m.to}` !== topMove?.slice(0, 4)) {
          arrows.push({
            from: m.from,
            to: m.to,
            color: 'rgba(217, 130, 43, 0.8)',
          });
        }
      } catch {
        // ignore
      }
    }
    return arrows;
  }, [currentFen, engineLines, lessonProgress, showBestArrow, studyMode]);

  const isGambitTab = activeTab === 'gambits' || activeLesson?.category === 'gambit';
  const currentOpeningHeader = activeLesson
    ? activeLesson.name
    : recognizedOpening
      ? recognizedOpening.name
      : 'Custom Analysis';
  const currentEco = activeLesson?.eco ?? recognizedOpening?.eco ?? 'CUSTOM';

  const navItems: Array<{ id: NavTab; label: string; mobileLabel: string; icon: typeof Compass }> = [
    { id: 'hub', label: 'Openings Hub', mobileLabel: 'Hub', icon: Compass },
    { id: 'openings', label: 'Openings Coach', mobileLabel: 'Openings', icon: GraduationCap },
    { id: 'gambits', label: 'Gambits Lab', mobileLabel: 'Gambits', icon: Zap },
    { id: 'repertoire', label: 'My Repertoire', mobileLabel: 'Saved', icon: Bookmark },
    { id: 'vs-bot', label: 'Play vs Stockfish', mobileLabel: 'Bot', icon: Swords },
    { id: 'friends', label: 'Play with Friends', mobileLabel: 'Friends', icon: Users },
  ];

  const handleSelectNavTab = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab === 'gambits' && activeLesson?.category !== 'gambit') {
      setActiveLesson(defaultGambit);
      setBoardTheme('wood');
      setMoves([]);
      setViewPly(0);
    } else if (tab === 'openings' && activeLesson?.category === 'gambit') {
      setActiveLesson(defaultOpening);
      setBoardTheme('green');
      setMoves([]);
      setViewPly(0);
    }
  };

  const isWorkspaceTab = activeTab === 'openings' || activeTab === 'gambits' || activeTab === 'vs-bot';

  return (
    <div className="min-h-screen flex bg-[var(--bg-surface)] text-[var(--text-primary)]">
      {/* Persistent Left Navigation Rail (Desktop — Stitch GambitAI layout) */}
      <aside className="hidden md:flex w-56 shrink-0 bg-[var(--bg-container-low)] border-r border-[var(--border-subtle)] min-h-screen flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="flex flex-col gap-6">
          <button
            onClick={() => setActiveTab('hub')}
            className="flex items-center gap-2.5 px-2 py-1 text-left"
          >
            <div className="w-9 h-9 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] flex items-center justify-center font-bold text-lg">
              ♞
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-lg font-semibold text-[var(--text-primary)] leading-tight">
                GambitAI
              </span>
              <span className="font-mono text-[11px] font-medium text-[var(--accent-primary)]">
                OPENINGS &amp; GAMBITS
              </span>
            </div>
          </button>

          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const activeAccent =
                item.id === 'gambits'
                  ? 'text-[var(--accent-secondary)]'
                  : 'text-[var(--accent-primary)]';
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectNavTab(item.id)}
                  className={`flex items-center gap-3 px-3 py-2 rounded text-left text-sm font-semibold transition ${
                    active
                      ? `bg-[var(--bg-container-high)] ${activeAccent} border border-[var(--border-subtle)]`
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-container)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Theme Switcher & Engine/Profile Card */}
        <div className="flex flex-col gap-3 pt-4 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="w-full px-3 py-2 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] flex items-center justify-between text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition"
          >
            <span className="inline-flex items-center gap-2">
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </span>
            <ArrowUpDown className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          </button>

          <div className="p-3 rounded-md bg-[var(--bg-container)] border border-[var(--border-subtle)] flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health.stockfishReady ? 'bg-[#81B64C]' : 'bg-amber-400'
                  }`}
                />
                Stockfish 19
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health.aiReady ? 'bg-[#81B64C]' : 'bg-rose-400'
                  }`}
                />
                Gemini
              </span>
            </div>
            <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              {repertoireStats.masteredIds.length}/{OPENING_LESSONS.length} lines mastered
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 md:pb-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-[var(--bg-container-low)] border-b border-[var(--border-subtle)] px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] flex items-center justify-center font-bold">
              ♞
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-sm font-bold text-[var(--text-primary)]">
                GambitAI
              </span>
              <span className="font-mono text-[10px] text-[var(--accent-primary)]">
                {activeTab === 'vs-bot' ? 'VS STOCKFISH' : `ECO ${currentEco}`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="w-8 h-8 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)]"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="flex-1 min-w-0 p-4 md:p-6">
          {activeTab === 'hub' && (
            <OpeningsAcademy
              selectedLessonId={activeLesson?.id ?? null}
              masteredIds={repertoireStats.masteredIds}
              onStartLesson={handleStartLesson}
              onResumeCoach={() =>
                setActiveTab(activeLesson?.category === 'gambit' ? 'gambits' : 'openings')
              }
            />
          )}

          {activeTab === 'repertoire' && (
            <MyRepertoire stats={repertoireStats} onPracticeLesson={handleStartLesson} />
          )}

          {activeTab === 'friends' && (
            <PlayWithFriends
              initialRoomCode={initialRoomParam}
              boardTheme={boardTheme}
              onReviewGame={handleReviewMultiplayerGame}
            />
          )}

          {isWorkspaceTab && (
            <div className="flex flex-col gap-4">
              {/* Top Workspace Header (Stitch Practice & Coach Header) */}
              <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex flex-col">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-headline text-[22px] leading-[28px] font-bold text-[var(--text-primary)]">
                      {activeTab === 'vs-bot' ? 'Play vs Stockfish 19' : currentOpeningHeader}
                    </h1>
                    <span
                      className={`px-2 py-0.5 rounded-sm font-mono text-xs font-semibold ${
                        isGambitTab
                          ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                          : 'bg-[var(--bg-container-high)] text-[var(--accent-primary)]'
                      }`}
                    >
                      {activeTab === 'vs-bot'
                        ? `SKILL ${botSkill}`
                        : isGambitTab
                          ? `GAMBIT · ECO ${currentEco}`
                          : `ECO ${currentEco}`}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {activeTab === 'vs-bot'
                      ? 'Play full games against Stockfish 19 with live move classification and AI Coach advice'
                      : isGambitTab
                        ? 'Sacrifice material for tempo & traps · Make book or custom moves with AI Coach'
                        : 'Interactive Opening Drill · Step-by-step AI Coach & Stockfish evaluation'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Play White / Black */}
                  <div className="inline-flex rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOrientation('white');
                        if (activeTab === 'vs-bot') {
                          setBotColor('b');
                          setMoves([]);
                          setViewPly(0);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-sm text-xs font-semibold transition ${
                        orientation === 'white'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Play White
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOrientation('black');
                        if (activeTab === 'vs-bot') {
                          setBotColor('w');
                          setMoves([]);
                          setViewPly(0);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-sm text-xs font-semibold transition ${
                        orientation === 'black'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Play Black
                    </button>
                  </div>

                  {/* Robot Auto-Move Toggle OR Stockfish Skill */}
                  {activeTab === 'vs-bot' ? (
                    <div className="inline-flex items-center gap-1.5 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs">
                      <Cpu className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      <select
                        value={botSkill}
                        onChange={(e) => setBotSkill(Number(e.target.value))}
                        className="bg-transparent text-[var(--text-primary)] font-semibold focus:outline-none"
                      >
                        <option value={1}>Skill 1 (~600)</option>
                        <option value={4}>Skill 4 (~1000)</option>
                        <option value={8}>Skill 8 (~1450)</option>
                        <option value={12}>Skill 12 (~1900)</option>
                        <option value={16}>Skill 16 (~2350)</option>
                        <option value={20}>Skill 20 (GM)</option>
                      </select>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRobotAutoMove((r) => !r)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        robotAutoMove
                          ? 'bg-[var(--bg-container-high)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-container)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      <span>Robot Auto-Move: {robotAutoMove ? 'ON' : 'OFF'}</span>
                    </button>
                  )}

                  {/* Board Theme Selector (Green / Wood / Slate) */}
                  <div className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)]">
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)] mr-0.5">
                      Board:
                    </span>
                    {(['green', 'wood', 'slate'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setBoardTheme(t)}
                        className={`px-2 py-0.5 rounded-sm text-xs font-semibold capitalize transition ${
                          boardTheme === t
                            ? 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </header>

              {/* Split Grid: 7 Cols Board Stage + 5 Cols AI Coach */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT STAGE: Player Bars + EvalBar + Board + Move Strip */}
                <section aria-label="Interactive chessboard" className="lg:col-span-7 flex flex-col gap-3">
                  {/* Top Opponent / Bot Bar */}
                  <div className="flex items-center justify-between px-3 py-2 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded bg-[var(--bg-container-highest)] text-[var(--accent-primary)] flex items-center justify-center">
                        <Cpu className="h-4 w-4" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {activeTab === 'vs-bot'
                            ? `Stockfish 19 (Skill ${botSkill})`
                            : `Sparring Bot (${orientation === 'white' ? 'Black' : 'White'})`}
                        </span>
                        <span className="font-mono text-xs text-[var(--accent-primary)]">
                          {isBotThinking
                            ? 'Calculating reply...'
                            : activeTab === 'vs-bot'
                              ? 'Live Stockfish evaluation on every move'
                              : robotAutoMove
                                ? 'Plays book replies automatically'
                                : 'Manual / Custom sandbox mode'}
                        </span>
                      </div>
                    </div>

                    <span className="font-mono text-sm font-semibold tabular-nums px-2.5 py-1 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
                      {evalDisplay}
                    </span>
                  </div>

                  {/* EvalBar + 8x8 Board */}
                  <div className="flex items-stretch gap-2.5 justify-center">
                    <div className="py-0.5">
                      <EvalBar
                        winPercentWhite={winPercentWhite}
                        evalDisplay={evalDisplay}
                        flipped={orientation === 'black'}
                        isEvaluating={isEngineBusy || isBotThinking}
                      />
                    </div>
                    <div className="flex-1 max-w-[560px]">
                      <ChessWorkspaceBoard
                        fen={currentFen}
                        orientation={orientation}
                        boardTheme={boardTheme}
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

                  {/* Bottom Player Bar */}
                  <div className="flex items-center justify-between px-3 py-2 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] flex items-center justify-center font-headline text-xs font-bold">
                        YOU
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          You ({orientation === 'white' ? 'White' : 'Black'})
                        </span>
                        <span className="text-xs text-[var(--text-secondary)]">
                          Drag/click pieces or use Next Best Move · Custom moves are graded live
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowBestArrow((s) => !s)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold border transition ${
                          showBestArrow
                            ? 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-container-high)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                        title="Toggle Stockfish best-move arrows"
                      >
                        {showBestArrow ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        <span className="hidden sm:inline">Arrows</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                        aria-label="Flip board orientation"
                        className="inline-flex items-center justify-center w-9 h-9 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition"
                      >
                        <ArrowUpDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Board Navigation & Move History Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewPly(0)}
                        disabled={viewPly === 0}
                        className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                        title="Start"
                      >
                        <ChevronFirst className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewPly((p) => Math.max(0, p - 1))}
                        disabled={viewPly === 0}
                        className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                        title="Previous move"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextBestMove}
                        className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 font-semibold text-xs inline-flex items-center gap-1.5 transition"
                      >
                        <span>Next Best Move</span>
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewPly((p) => Math.min(moves.length, p + 1))}
                        disabled={viewPly >= moves.length}
                        className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                        title="Next move"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewPly(moves.length)}
                        disabled={viewPly >= moves.length}
                        className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                        title="Latest move"
                      >
                        <ChevronLast className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => resetBoard(true)}
                        className="px-2.5 py-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                      </button>
                    </div>

                    {/* Mode switcher for Learn / Practice / Review */}
                    {activeTab !== 'vs-bot' && (
                      <div className="flex items-center gap-1">
                        {(['learn', 'practice', 'sandbox', 'review'] as const).map((m) => (
                          <button
                            key={m}
                            onClick={() => setStudyMode(m)}
                            className={`px-2 py-1 rounded-sm text-[11px] font-semibold capitalize transition ${
                              studyMode === m
                                ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                                : 'bg-[var(--bg-container-high)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {m === 'sandbox' ? 'Free' : m}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Interactive Move History Pills */}
                  {moves.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] font-mono text-xs">
                      {moves.map((m) => {
                        const active = viewPly === m.ply;
                        const meta = m.evaluation ? CLASSIFICATION_META[m.evaluation.classification] : null;
                        return (
                          <button
                            key={m.id}
                            onClick={() => setViewPly(m.ply)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm border transition ${
                              active
                                ? 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)] border-[var(--accent-primary)] font-bold'
                                : 'bg-[var(--bg-container-high)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                            }`}
                          >
                            <span>
                              {m.color === 'w' ? `${m.moveNumber}. ` : ''}
                              {m.san}
                            </span>
                            {meta && <span className={`text-[10px] ${meta.textClass}`}>{meta.symbol}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Theory Step / Next Book Continuations / Review Card */}
                  {studyMode === 'review' || gameReview ? (
                    <GameReviewPanel
                      review={gameReview}
                      isReviewing={isReviewing}
                      playersLabel={reviewPlayersLabel}
                      activePly={viewPly}
                      onSelectPly={(ply) => setViewPly(ply)}
                      onStartReview={() => handleRunGameReview()}
                      hasMoves={moves.length > 0}
                    />
                  ) : (
                    activeLesson &&
                    activeTab !== 'vs-bot' && (
                      <div className="rounded-md bg-[var(--bg-container)] border border-[var(--border-subtle)] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${
                              isGambitTab ? 'text-[var(--accent-secondary)]' : 'text-[var(--accent-primary)]'
                            }`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {lessonProgress?.isOnBook ? 'Theory Step' : 'Custom Deviation (Stockfish Active)'}
                          </span>
                          <button
                            onClick={() => setActiveTab('hub')}
                            className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                          >
                            Browse All Openings &amp; Gambits →
                          </button>
                        </div>

                        <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                          {lessonProgress?.currentNote ||
                            (lessonProgress?.isOnBook
                              ? activeLesson.summary
                              : 'You deviated from book theory—Stockfish 19 and your AI Coach are evaluating your custom variation.')}
                        </p>

                        {lessonProgress?.isOnBook && lessonProgress.nextBookMoves.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                              Book Moves:
                            </span>
                            {lessonProgress.nextBookMoves.map((node) => (
                              <button
                                key={node.san}
                                onClick={() => playMoveInWorkspace(node.san)}
                                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-xs font-semibold border transition ${
                                  node.tag === 'trap' || node.tag === 'refutation'
                                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-400'
                                    : node.tag === 'sideline'
                                      ? 'border-[var(--accent-secondary)] bg-[var(--bg-container-high)] text-[var(--accent-secondary)]'
                                      : 'border-[var(--accent-primary)] bg-[var(--bg-container-high)] text-[var(--accent-primary)]'
                                }`}
                              >
                                <span>{node.san}</span>
                                {node.tag && <span className="font-sans text-[10px] opacity-80">({node.tag})</span>}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  )}
                </section>

                {/* RIGHT STAGE: AI Chess / Gambit Coach Panel */}
                <div className="lg:col-span-5 lg:sticky lg:top-6 lg:h-[calc(100vh-110px)]">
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
                    onPlaySuggestedMove={(uciOrSan) => playMoveInWorkspace(uciOrSan)}
                    lastEvaluation={lastVisibleMove?.evaluation ?? null}
                    engineLines={engineLines}
                    isEngineBusy={isEngineBusy}
                    openingLabel={
                      activeTab === 'vs-bot'
                        ? `Stockfish Skill ${botSkill}`
                        : `${currentOpeningHeader} · ECO ${currentEco}`
                    }
                    isOnBook={activeLesson ? lessonProgress?.isOnBook : Boolean(recognizedOpening)}
                    isGambitMode={isGambitTab}
                    moveCountLabel={moves.length > 0 ? `Ply ${viewPly}/${moves.length}` : undefined}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation (Stitch Mobile layout) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-container-low)] border-t border-[var(--border-subtle)] grid grid-cols-6 py-2"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelectNavTab(item.id)}
              className={`flex flex-col items-center gap-0.5 ${
                active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="text-[10px] font-semibold">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

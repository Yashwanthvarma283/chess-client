import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Grid3x3,
  LogIn,
  Menu,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Square as SquareIcon,
  Swords,
  Trophy,
  User as UserIcon,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  analyzePosition,
  evaluateMove,
  getEngineMove,
  reviewGame,
  saveChessComGameReview,
  saveUserSettings,
  streamCoachChat,
  type CoachContextPayload,
} from './services/api';
import { useAuth } from './context/AuthContext';
import { AuthModal } from './components/AuthModal';
import { ChessComGamesPage } from './components/ChessComGamesPage';
import {
  OPENING_LESSONS,
  lookupLessonProgress,
  recognizeOpeningByFen,
} from './data/openings';
import {
  buildRouteUrl,
  parseLocation,
  type PageRoute,
} from './utils/router';
import { ChessWorkspaceBoard, type BoardArrow } from './components/ChessWorkspaceBoard';
import { EvalBar } from './components/EvalBar';
import { CapturedPiecesPanel } from './components/CapturedPiecesPanel';
import { AiCoachPanel } from './components/AiCoachPanel';
import { CatalogListPage } from './components/CatalogListPage';
import { MyRepertoire, type RepertoireStats } from './components/MyRepertoire';
import { OpeningLessonStudio, type QuizSessionState } from './components/OpeningLessonStudio';
import { GmAvatar } from './components/GmAvatar';
import { PlayWithFriends } from './components/PlayWithFriends';
import { GameReviewPanel } from './components/GameReviewPanel';
import {
  buildGmLevelIntroNarration,
  buildGmQuizPromptNarration,
  buildGmQuizResultNarration,
  buildGmStepNarration,
  getGmCoachById,
} from './data/gmCoaches';
import {
  computeStars,
  getCurriculumForLesson,
  getOpeningCompletionSummary,
  levelStorageKey,
  loadCurriculumProgress,
  saveCurriculumProgress,
} from './data/openingCurriculum';
import { gmVoiceEngine } from './utils/gmVoice';
import {
  SettingsPage,
  getBotStrengthTier,
  normalizeBotSkill,
  type AppSettings,
} from './components/SettingsPage';
import { BoardEditorPage } from './components/BoardEditorPage';
import { CLASSIFICATION_META } from './components/ClassificationBadge';
import {
  CONTROL_GREEN,
  CONTROL_RED,
  computeControlLinesFromFen,
  flipFenTurn,
  getOpponentLegalMovesSan,
  isValidSquare,
  mergeUniqueArrows,
} from './utils/controlLines';
import {
  INITIAL_BOT_SESSION,
  pickFallbackBotMoveUci,
  selectSessionMoveUci,
  type BotSessionState,
} from './utils/botSessionStrategy';
import { playChessSound, setSoundsEnabled } from './utils/sounds';
import type {
  BoardAction,
  CoachMessage,
  CurriculumProgressState,
  EngineLine,
  GameReviewResult,
  GmCoachId,
  ImportedChessComGame,
  LessonLevelNumber,
  OpeningLesson,
  PlayedMoveNode,
} from './types/chess';

const START_FEN = new Chess().fen();

const DEFAULT_SETTINGS: AppSettings = {
  robotAutoMove: true,
  boardTheme: 'green',
  isDark: true,
  showBestArrow: true,
  autoExplain: true,
  soundEnabled: true,
  botSkill: 8,
};

export default function App() {
  const { user, openAuthModal } = useAuth();

  const initialLoc = useMemo(
    () => parseLocation(window.location.pathname, window.location.search),
    [],
  );
  const initialRoomParam = initialLoc.roomCode;
  const initialLesson = useMemo(
    () =>
      initialLoc.lessonId
        ? OPENING_LESSONS.find((l) => l.id === initialLoc.lessonId) ?? null
        : null,
    [initialLoc.lessonId],
  );

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('chess_studio_settings') || '{}');
      const merged = { ...DEFAULT_SETTINGS, ...saved };
      return { ...merged, botSkill: normalizeBotSkill(Number(merged.botSkill) || 8) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = {
          ...prev,
          ...patch,
          botSkill: normalizeBotSkill(patch.botSkill ?? prev.botSkill),
        };
        settingsRef.current = next;
        localStorage.setItem('chess_studio_settings', JSON.stringify(next));
        if (user) {
          void saveUserSettings(next as unknown as Record<string, unknown>).catch(() => {});
        }
        return next;
      });
    },
    [user],
  );

  useEffect(() => {
    if (!user?.settings) return;
    setSettings((prev) => {
      const merged = {
        ...prev,
        ...(user.settings as Partial<AppSettings>),
      };
      const normalized = {
        ...merged,
        botSkill: normalizeBotSkill(Number(merged.botSkill) || prev.botSkill),
      };
      settingsRef.current = normalized;
      localStorage.setItem('chess_studio_settings', JSON.stringify(normalized));
      return normalized;
    });
  }, [user?.id]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.isDark);
    setSoundsEnabled(settings.soundEnabled);
  }, [settings.isDark, settings.soundEnabled]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [route, setRoute] = useState<PageRoute>(initialLoc.route);
  const [activeLesson, setActiveLesson] = useState<OpeningLesson | null>(initialLesson);
  const [showReviewPanel, setShowReviewPanel] = useState(false);

  // Openings & Gambits GM Curriculum, Voice, Levels & Quiz state
  const [curriculumProgress, setCurriculumProgress] = useState<CurriculumProgressState>(() =>
    loadCurriculumProgress(),
  );
  const curriculumProgressRef = useRef<CurriculumProgressState>(curriculumProgress);
  curriculumProgressRef.current = curriculumProgress;

  const updateCurriculumProgress = useCallback(
    (updater: (prev: CurriculumProgressState) => CurriculumProgressState) => {
      setCurriculumProgress((prev) => {
        const next = updater(prev);
        curriculumProgressRef.current = next;
        saveCurriculumProgress(next);
        return next;
      });
    },
    [],
  );

  const [activeLevel, setActiveLevel] = useState<LessonLevelNumber>(1);
  const activeLevelRef = useRef<LessonLevelNumber>(1);
  activeLevelRef.current = activeLevel;

  const [quizSession, setQuizSession] = useState<QuizSessionState | null>(null);
  const [hintArrow, setHintArrow] = useState<BoardArrow | null>(null);

  const navigateTo = useCallback(
    (
      target: PageRoute,
      opts?: { lessonId?: string; roomCode?: string; replace?: boolean },
    ) => {
      setRoute(target);
      const nextUrl = buildRouteUrl(target, opts);
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (currentUrl !== nextUrl) {
        if (opts?.replace) {
          window.history.replaceState(null, '', nextUrl);
        } else {
          window.history.pushState(null, '', nextUrl);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (initialLoc.authModal && !searchParams.has('code') && !searchParams.has('error')) {
      openAuthModal(initialLoc.authModal);
    }
    if (window.location.pathname === '/' && !initialLoc.roomCode) {
      window.history.replaceState(null, '', buildRouteUrl(initialLoc.route));
    }
  }, [initialLoc, openAuthModal]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocation(window.location.pathname, window.location.search);
      setRoute(parsed.route);
      if (parsed.lessonId) {
        const found = OPENING_LESSONS.find((l) => l.id === parsed.lessonId) ?? null;
        setActiveLesson(found);
        if (found) {
          setOrientation(found.color === 'w' ? 'white' : 'black');
        }
      }
      if (parsed.authModal) {
        openAuthModal(parsed.authModal);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [openAuthModal]);

  useEffect(() => {
    const titles: Record<PageRoute, string> = {
      'openings-list': 'Openings Coach — GambitAI',
      'gambits-list': 'Gambits Lab — GambitAI',
      'study-board': activeLesson ? `${activeLesson.name} — GambitAI` : 'Analysis Board — GambitAI',
      repertoire: 'My Repertoire — GambitAI',
      'chesscom-games': 'Chess.com Games — GambitAI',
      'vs-bot': 'Play vs Bot — GambitAI',
      'board-editor': 'Board Editor — GambitAI',
      friends: 'Play with Friends — GambitAI',
      settings: 'Settings — GambitAI',
    };
    document.title = titles[route];
  }, [activeLesson, route]);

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
  const [orientation, setOrientation] = useState<'white' | 'black'>(() =>
    initialLesson?.color === 'b' ? 'black' : 'white',
  );
  const movesRef = useRef<PlayedMoveNode[]>([]);
  const viewPlyRef = useRef<number>(0);
  movesRef.current = moves;
  viewPlyRef.current = viewPly;

  // Engine live analysis state
  const [engineLines, setEngineLines] = useState<EngineLine[]>([]);
  const [winPercentWhite, setWinPercentWhite] = useState<number>(52);
  const [evalDisplay, setEvalDisplay] = useState<string>('+0.2');
  const [isEngineBusy, setIsEngineBusy] = useState(false);

  // Vs Bot state & Practice Session state
  const [botColor, setBotColor] = useState<'w' | 'b'>('b');
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [botSession, setBotSession] = useState<BotSessionState>(INITIAL_BOT_SESSION);
  const botColorRef = useRef<'w' | 'b'>('b');
  const routeRef = useRef<PageRoute>(route);
  const botRequestIdRef = useRef<number>(0);
  const botSessionRef = useRef<BotSessionState>(INITIAL_BOT_SESSION);
  const playMoveRef = useRef<
    | ((
        moveInput: { from: string; to: string; promotion?: string } | string,
        opts?: {
          skipBotReply?: boolean;
          suppressAutoCoach?: boolean;
          explicitBaseMoves?: PlayedMoveNode[];
          lessonOverride?: OpeningLesson | null;
          routeOverride?: PageRoute;
          allowOffTurnSide?: 'w' | 'b' | 'auto';
          botColorOverride?: 'w' | 'b';
        },
      ) => Promise<boolean>)
    | null
  >(null);
  botColorRef.current = botColor;
  routeRef.current = route;
  botSessionRef.current = botSession;

  // Game Review state
  const [gameReview, setGameReview] = useState<GameReviewResult | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewPlayersLabel, setReviewPlayersLabel] = useState<string | undefined>(undefined);
  const [reviewPanelTab, setReviewPanelTab] = useState<'report' | 'coach'>('report');
  const [reviewGameMeta, setReviewGameMeta] = useState<{
    whitePlayer?: string;
    blackPlayer?: string;
    result?: string;
    openingName?: string;
  } | null>(null);

  // Coach Chat & temporary explanation lines state
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);
  const [isCoachStreaming, setIsCoachStreaming] = useState(false);
  const [explainArrows, setExplainArrows] = useState<BoardArrow[]>([]);
  const coachAbortRef = useRef<AbortController | null>(null);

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

  const isBoardRoute = route === 'study-board' || route === 'vs-bot';
  const isSingleScreenRoute = isBoardRoute || route === 'board-editor';

  // Ensure page stays at top and clear temporary explanation lines / voice when switching routes
  useEffect(() => {
    window.scrollTo(0, 0);
    setExplainArrows([]);
    setHintArrow(null);
    if (route !== 'study-board') {
      gmVoiceEngine.stop();
    }
  }, [route]);

  useEffect(() => {
    if (!isBoardRoute) return;
    if (lastVisibleMove?.evaluation) {
      setWinPercentWhite(lastVisibleMove.evaluation.winPercentAfter);
      setEvalDisplay(lastVisibleMove.evaluation.evalAfter);
    } else if (viewPly === 0) {
      setWinPercentWhite(52);
      setEvalDisplay('+0.2');
    }
    let cancelled = false;
    setIsEngineBusy(true);
    analyzePosition(currentFen, { depth: 11, multiPV: 3 })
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
  }, [currentFen, isBoardRoute]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        setExplainArrows([]);
        setViewPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        setExplainArrows([]);
        setViewPly((p) => Math.min(moves.length, p + 1));
      }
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
      gameReviewOverride?: GameReviewResult | null;
      reviewMetaOverride?: {
        whitePlayer?: string;
        blackPlayer?: string;
        result?: string;
        openingName?: string;
      } | null;
      userColorOverride?: 'w' | 'b';
      modeOverride?: CoachContextPayload['mode'];
    }): CoachContextPayload => {
      const fenToUse = override?.fen ?? currentFen;
      const historySan = override?.historySan ?? visibleMoves.map((m) => m.san);
      const lastNode = override?.lastMoveNode !== undefined ? override?.lastMoveNode : lastVisibleMove;
      const lines = override?.lines ?? engineLines;
      const chessObj = new Chess(fenToUse);
      const rec = recognizeOpeningByFen(fenToUse);
      const bookProg = activeLesson ? lookupLessonProgress(activeLesson, historySan) : null;
      const userColor: 'w' | 'b' =
        override?.userColorOverride ??
        (route === 'vs-bot'
          ? botColorRef.current === 'w'
            ? 'b'
            : 'w'
          : orientation === 'white'
            ? 'w'
            : 'b');
      const activeReview = override?.gameReviewOverride !== undefined ? override.gameReviewOverride : gameReview;
      const activeReviewMeta = override?.reviewMetaOverride !== undefined ? override.reviewMetaOverride : reviewGameMeta;

      return {
        mode: override?.modeOverride ?? (route === 'vs-bot' ? 'sandbox' : showReviewPanel ? 'review' : 'practice'),
        fen: fenToUse,
        turn: chessObj.turn(),
        userColor,
        moveHistorySan: historySan,
        legalMovesSan: chessObj.moves(),
        opponentLegalMovesSan: getOpponentLegalMovesSan(fenToUse),
        session:
          route === 'vs-bot' && botSessionRef.current.active
            ? {
                active: true,
                openingName: botSessionRef.current.openingName,
                styleRule: botSessionRef.current.styleRule,
                directives: botSessionRef.current.directives,
                botColor: botColorRef.current,
              }
            : undefined,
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
        gameReview: activeReview
          ? {
              whitePlayer: activeReviewMeta?.whitePlayer,
              blackPlayer: activeReviewMeta?.blackPlayer,
              result: activeReviewMeta?.result,
              openingName: activeReviewMeta?.openingName,
              whiteAccuracy: activeReview.whiteAccuracy,
              blackAccuracy: activeReview.blackAccuracy,
              projectedRating: activeReview.projectedRating,
              phases: activeReview.phases,
              summary: activeReview.summary,
              keyMoments: activeReview.moves
                .filter((m) => ['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder'].includes(m.classification))
                .map((m) => ({
                  ply: m.ply,
                  moveNumber: m.moveNumber,
                  color: m.color,
                  moveSan: m.moveSan,
                  classification: m.classification,
                  evalBefore: m.evalBefore,
                  evalAfter: m.evalAfter,
                  bestMoveSan: m.bestMoveSan,
                  winPercentLoss: m.winPercentLoss,
                })),
            }
          : undefined,
      };
    },
    [activeLesson, currentFen, engineLines, gameReview, lastVisibleMove, orientation, reviewGameMeta, route, showReviewPanel, visibleMoves],
  );

  const triggerBotMove = useCallback(
    async (
      baseMoves: PlayedMoveNode[],
      fen: string,
      targetBotColor: 'w' | 'b',
      sessionOverride?: BotSessionState,
    ) => {
      let probeCheck: Chess;
      try {
        probeCheck = new Chess(fen);
      } catch {
        return;
      }
      if (probeCheck.isGameOver() || probeCheck.turn() !== targetBotColor) return;

      const reqId = ++botRequestIdRef.current;
      const activeSession = sessionOverride ?? botSessionRef.current;
      setIsBotThinking(true);

      try {
        let chosenUci: string | null = null;

        if (activeSession.active) {
          if (baseMoves.length === 0) {
            const openingPick = selectSessionMoveUci(
              fen,
              baseMoves,
              targetBotColor,
              activeSession,
              undefined,
            );
            if (openingPick) {
              await new Promise((r) => setTimeout(r, 180));
              chosenUci = openingPick;
            }
          }

          if (!chosenUci) {
            try {
              const analysis = await analyzePosition(fen, { depth: 9, multiPV: 6 });
              if (botRequestIdRef.current !== reqId) return;
              chosenUci = selectSessionMoveUci(
                fen,
                baseMoves,
                targetBotColor,
                activeSession,
                analysis.lines,
              );
            } catch {
              chosenUci = selectSessionMoveUci(
                fen,
                baseMoves,
                targetBotColor,
                activeSession,
                undefined,
              );
            }
          }
        }

        if (!chosenUci) {
          try {
            const reply = await getEngineMove(fen, { skillLevel: settingsRef.current.botSkill });
            chosenUci = reply.moveUci;
          } catch {
            chosenUci = pickFallbackBotMoveUci(fen, baseMoves, targetBotColor, activeSession);
          }
        }

        if (!chosenUci || botRequestIdRef.current !== reqId || routeRef.current !== 'vs-bot') {
          return;
        }

        await playMoveRef.current?.(chosenUci, {
          skipBotReply: true,
          suppressAutoCoach: true,
          explicitBaseMoves: baseMoves,
          routeOverride: 'vs-bot',
          botColorOverride: targetBotColor,
        });
      } finally {
        if (botRequestIdRef.current === reqId) {
          setIsBotThinking(false);
        }
      }
    },
    [settings.botSkill],
  );

  const switchVsBotSide = useCallback(
    (userPlays: 'w' | 'b') => {
      const nextBotColor: 'w' | 'b' = userPlays === 'w' ? 'b' : 'w';
      ++botRequestIdRef.current;
      setIsBotThinking(false);
      setExplainArrows([]);
      botColorRef.current = nextBotColor;
      setBotColor(nextBotColor);
      setOrientation(userPlays === 'w' ? 'white' : 'black');
      movesRef.current = [];
      viewPlyRef.current = 0;
      setMoves([]);
      setViewPly(0);
      setGameReview(null);
      if (nextBotColor === 'w') {
        triggerBotMove([], START_FEN, 'w');
      }
    },
    [triggerBotMove],
  );

  const handleStartBotSession = useCallback(() => {
    ++botRequestIdRef.current;
    coachAbortRef.current?.abort();
    setIsCoachStreaming(false);
    setIsBotThinking(false);
    setExplainArrows([]);
    const nextSession: BotSessionState = {
      active: true,
      openingName: undefined,
      preferredMoves: [],
      styleRule: undefined,
      directives: [],
    };
    botSessionRef.current = nextSession;
    setBotSession(nextSession);
    movesRef.current = [];
    viewPlyRef.current = 0;
    setMoves([]);
    setViewPly(0);
    setGameReview(null);
    setCoachMessages([
      {
        id: `session-start-${Date.now()}`,
        role: 'assistant',
        content:
          'Session started! Tell me any opening, system (like "Play with the London System"), or command for this session. I will remember everything until you click Stop Session.',
        timestamp: Date.now(),
      },
    ]);
    if (botColorRef.current === 'w') {
      triggerBotMove([], START_FEN, 'w', nextSession);
    }
  }, [triggerBotMove]);

  const handleStopBotSession = useCallback(() => {
    ++botRequestIdRef.current;
    coachAbortRef.current?.abort();
    setIsCoachStreaming(false);
    setIsBotThinking(false);
    setExplainArrows([]);
    botSessionRef.current = INITIAL_BOT_SESSION;
    setBotSession(INITIAL_BOT_SESSION);
    setCoachMessages([]);
    movesRef.current = [];
    viewPlyRef.current = 0;
    setMoves([]);
    setViewPly(0);
    setGameReview(null);
    if (botColorRef.current === 'w') {
      triggerBotMove([], START_FEN, 'w', INITIAL_BOT_SESSION);
    }
  }, [triggerBotMove]);

  const runCoachPrompt = useCallback(
    async (
      userText: string,
      opts?: { silentUserBubble?: boolean; contextOverride?: CoachContextPayload },
    ) => {
      coachAbortRef.current?.abort();
      const controller = new AbortController();
      coachAbortRef.current = controller;
      setExplainArrows([]);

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
        ...coachMessages
          .slice(-8)
          .filter((m) => !m.content.startsWith('Coach unavailable:'))
          .map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: userText },
      ];

      try {
        const queuedMoves: string[] = [];
        let linesLabelRecorded = false;
        const myColorNow: 'w' | 'b' =
          route === 'vs-bot' ? (botColor === 'w' ? 'b' : 'w') : orientation === 'white' ? 'w' : 'b';
        const recordExec = (label: string) => {
          setCoachMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, actionsExecuted: [...(m.actionsExecuted ?? []), label] }
                : m,
            ),
          );
        };

        await streamCoachChat({
          context: ctx,
          messages: historyForApi,
          isAutoMoveFeedback: Boolean(opts?.silentUserBubble),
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
          onAction: async (action: BoardAction) => {
            if (action.type === 'PLAY_MOVE' && action.move) {
              const latestBase = movesRef.current.slice(0, viewPlyRef.current);
              const latestFen =
                latestBase.length === 0 ? START_FEN : latestBase[latestBase.length - 1].fenAfter;
              const turnNow = new Chess(latestFen).turn();
              const userColorNow = orientation === 'white' ? 'w' : 'b';
              const isOpponentTurn =
                route === 'vs-bot' ? turnNow === botColor : turnNow !== userColorNow;
              const isHypotheticalOtherSide = Boolean(action.side && action.side !== turnNow);
              const ok = await playMoveInWorkspace(action.move, {
                suppressAutoCoach: true,
                skipBotReply: isOpponentTurn || isHypotheticalOtherSide,
                explicitBaseMoves: latestBase,
                allowOffTurnSide: action.side ?? 'auto',
              });
              if (ok) recordExec(`Played ${action.move}`);
            } else if (action.type === 'PLAY_MOVES' && Array.isArray(action.moves)) {
              for (const mv of action.moves) {
                queuedMoves.push(mv);
              }
              let currentBase = movesRef.current.slice(0, viewPlyRef.current);
              for (const mv of queuedMoves) {
                const ok = await playMoveInWorkspace(mv, {
                  suppressAutoCoach: true,
                  skipBotReply: true,
                  explicitBaseMoves: currentBase,
                });
                if (!ok) break;
                currentBase = movesRef.current.slice(0, viewPlyRef.current);
                recordExec(`Played ${mv}`);
              }
              queuedMoves.length = 0;
            } else if (action.type === 'SHOW_CONTROL_LINES') {
              const latestBase = movesRef.current.slice(0, viewPlyRef.current);
              const latestFen =
                latestBase.length === 0 ? START_FEN : latestBase[latestBase.length - 1].fenAfter;
              const computed = computeControlLinesFromFen(latestFen, myColorNow, {
                focusSquares: Array.isArray(action.focusSquares) ? action.focusSquares : undefined,
              });
              setExplainArrows((prev) => mergeUniqueArrows(prev, computed));
              if (!linesLabelRecorded) {
                linesLabelRecorded = true;
                recordExec('Control lines');
              }
            } else if (action.type === 'DRAW_LINES') {
              const nextArrows: BoardArrow[] = [];
              for (const r of action.red ?? []) {
                if (r && isValidSquare(r.from) && isValidSquare(r.to)) {
                  nextArrows.push({ from: r.from, to: r.to, color: CONTROL_RED });
                }
              }
              for (const g of action.green ?? []) {
                if (g && isValidSquare(g.from) && isValidSquare(g.to)) {
                  nextArrows.push({ from: g.from, to: g.to, color: CONTROL_GREEN });
                }
              }
              if (nextArrows.length > 0) {
                setExplainArrows((prev) => mergeUniqueArrows(prev, nextArrows));
                if (!linesLabelRecorded) {
                  linesLabelRecorded = true;
                  recordExec('Control lines');
                }
              }
            } else if (action.type === 'CLEAR_LINES') {
              setExplainArrows([]);
            } else if (action.type === 'SET_BOT_COLOR' && (action.color === 'w' || action.color === 'b')) {
              if (routeRef.current === 'vs-bot') {
                switchVsBotSide(action.color === 'w' ? 'b' : 'w');
                recordExec(`Bot plays ${action.color === 'w' ? 'White' : 'Black'}`);
              }
            } else if (action.type === 'SET_SESSION_STRATEGY') {
              if (routeRef.current === 'vs-bot') {
                const prevSession = botSessionRef.current;
                const directiveText = action.directive?.trim() || userText.trim();
                const nextDirectives = prevSession.directives.includes(directiveText)
                  ? prevSession.directives
                  : [...prevSession.directives, directiveText].slice(-12);
                const nextSession: BotSessionState = {
                  active: true,
                  openingName: action.openingName ?? prevSession.openingName,
                  preferredMoves:
                    Array.isArray(action.preferredMoves) && action.preferredMoves.length > 0
                      ? action.preferredMoves
                      : prevSession.preferredMoves,
                  styleRule: action.styleRule ?? prevSession.styleRule,
                  directives: nextDirectives,
                };
                botSessionRef.current = nextSession;
                setBotSession(nextSession);

                const nextBotColor =
                  action.botColor === 'w' || action.botColor === 'b'
                    ? action.botColor
                    : botColorRef.current;

                if (nextBotColor !== botColorRef.current) {
                  botColorRef.current = nextBotColor;
                  setBotColor(nextBotColor);
                  setOrientation(nextBotColor === 'w' ? 'black' : 'white');
                }

                recordExec(nextSession.openingName ? `Session: ${nextSession.openingName}` : 'Session rule saved');

                const currentMoves = movesRef.current.slice(0, viewPlyRef.current);
                const shouldRestartOpening =
                  nextSession.preferredMoves.length > 0 &&
                  (currentMoves.length === 0 ||
                    (currentMoves.length === 1 &&
                      nextBotColor === 'w' &&
                      currentMoves[0].san !== nextSession.preferredMoves[0]));

                if (shouldRestartOpening) {
                  ++botRequestIdRef.current;
                  movesRef.current = [];
                  viewPlyRef.current = 0;
                  setMoves([]);
                  setViewPly(0);
                  setGameReview(null);
                  if (nextBotColor === 'w') {
                    triggerBotMove([], START_FEN, 'w', nextSession);
                  }
                } else {
                  const latestFen =
                    currentMoves.length === 0
                      ? START_FEN
                      : currentMoves[currentMoves.length - 1].fenAfter;
                  if (new Chess(latestFen).turn() === nextBotColor) {
                    triggerBotMove(currentMoves, latestFen, nextBotColor, nextSession);
                  }
                }
              }
            } else if (action.type === 'GO_BACK') {
              const steps = Math.max(1, action.steps ?? 1);
              const nextPly = Math.max(0, viewPlyRef.current - steps);
              viewPlyRef.current = nextPly;
              setViewPly(nextPly);
              recordExec(`Back ${steps}`);
            } else if (action.type === 'GO_FORWARD') {
              const steps = Math.max(1, action.steps ?? 1);
              const nextPly = Math.min(movesRef.current.length, viewPlyRef.current + steps);
              viewPlyRef.current = nextPly;
              setViewPly(nextPly);
              recordExec(`Forward ${steps}`);
            } else if (action.type === 'RESET_BOARD') {
              resetBoard();
              recordExec('Board reset');
            } else if (action.type === 'FLIP_BOARD') {
              setOrientation((o) => (o === 'white' ? 'black' : 'white'));
              recordExec('Board flipped');
            }
          },
          onDone: (meta) => {
            setCoachMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, model: meta.model } : m)),
            );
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
    [buildCoachContext, coachMessages],
  );

  const playMoveInWorkspace = useCallback(
    async (
      moveInput: { from: string; to: string; promotion?: string } | string,
      opts?: {
        skipBotReply?: boolean;
        suppressAutoCoach?: boolean;
        explicitBaseMoves?: PlayedMoveNode[];
        lessonOverride?: OpeningLesson | null;
        routeOverride?: PageRoute;
        allowOffTurnSide?: 'w' | 'b' | 'auto';
        botColorOverride?: 'w' | 'b';
      },
    ): Promise<boolean> => {
      const activeRoute = opts?.routeOverride ?? route;
      const lesson = opts?.lessonOverride !== undefined ? opts.lessonOverride : activeLesson;
      const baseMoves = opts?.explicitBaseMoves ?? movesRef.current.slice(0, viewPlyRef.current);
      const baseFen =
        baseMoves.length === 0 ? START_FEN : baseMoves[baseMoves.length - 1].fenAfter;
      let effectiveBaseFen = baseFen;
      let probe = new Chess(baseFen);

      const attemptMoveOn = (targetProbe: Chess) => {
        if (typeof moveInput === 'string') {
          return /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(moveInput)
            ? targetProbe.move({
                from: moveInput.slice(0, 2),
                to: moveInput.slice(2, 4),
                promotion: moveInput[4],
              })
            : targetProbe.move(moveInput);
        }
        return targetProbe.move({
          from: moveInput.from,
          to: moveInput.to,
          promotion: moveInput.promotion ?? 'q',
        });
      };

      let played = null;
      const mustTryOtherSide =
        Boolean(opts?.allowOffTurnSide) &&
        opts?.allowOffTurnSide !== 'auto' &&
        opts?.allowOffTurnSide !== probe.turn();

      if (!mustTryOtherSide) {
        try {
          played = attemptMoveOn(probe);
        } catch {
          played = null;
        }
      }

      if (!played && opts?.allowOffTurnSide) {
        const targetSide =
          opts.allowOffTurnSide === 'auto'
            ? probe.turn() === 'w'
              ? 'b'
              : 'w'
            : opts.allowOffTurnSide;
        const flipped = flipFenTurn(baseFen, targetSide);
        if (flipped) {
          try {
            const altProbe = new Chess(flipped);
            played = attemptMoveOn(altProbe);
            if (played) {
              probe = altProbe;
              effectiveBaseFen = flipped;
            }
          } catch {
            played = null;
          }
        }
      }

      if (!played) return false;

      const fenAfter = probe.fen();
      const uci = `${played.from}${played.to}${played.promotion ?? ''}`;
      const newHistorySan = [...baseMoves.map((m) => m.san), played.san];
      const bookLookup = lesson ? lookupLessonProgress(lesson, newHistorySan) : null;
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
        fenBefore: effectiveBaseFen,
        fenAfter,
        isBook,
        stepNote,
      };

      const nextMoves = [...baseMoves, newNode];
      movesRef.current = nextMoves;
      viewPlyRef.current = nextMoves.length;
      setMoves(nextMoves);
      setViewPly(nextMoves.length);
      setGameReview(null);

      saveStats((prev) => {
        const nextMastered =
          lesson &&
          bookLookup?.isOnBook &&
          bookLookup.nextBookMoves.length === 0 &&
          !prev.masteredIds.includes(lesson.id)
            ? [...prev.masteredIds, lesson.id]
            : prev.masteredIds;

        const nextAcc = { ...prev.lineAccuracy };
        if (lesson && bookLookup?.isOnBook) {
          nextAcc[lesson.id] = Math.max(
            nextAcc[lesson.id] ?? 0,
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

      setHintArrow(null);

      // If studying a lesson level, sync GM voice narration & level completion
      if (activeRoute === 'study-board' && lesson) {
        const curr = getCurriculumForLesson(lesson);
        const lvlObj = curr.levels[activeLevelRef.current - 1] ?? curr.levels[0];
        const expectedStep = lvlObj.steps[baseMoves.length];
        const matchesPrefix = baseMoves.every((m, idx) => lvlObj.steps[idx]?.san === m.san);
        if (matchesPrefix && expectedStep && expectedStep.san === played.san) {
          const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
          speakWithActiveGm(
            buildGmStepNarration(gm, expectedStep, lesson, expectedStep.color === lesson.color)
              .spokenText,
          );
          if (baseMoves.length + 1 >= lvlObj.steps.length) {
            markLevelLessonCompleted(lesson.id, activeLevelRef.current, lvlObj.quiz.length);
          }
        }
      }

      // Trigger bot/robot opponent move immediately without waiting for evaluation or AI
      const userColor = orientation === 'white' ? 'w' : 'b';
      if (
        activeRoute === 'study-board' &&
        settings.robotAutoMove &&
        !opts?.skipBotReply &&
        !probe.isGameOver() &&
        probe.turn() !== userColor
      ) {
        const levelNextSan = (() => {
          if (!lesson) return null;
          const curr = getCurriculumForLesson(lesson);
          const lvlObj = curr.levels[activeLevelRef.current - 1] ?? curr.levels[0];
          const prefixMatches = nextMoves.every((m, idx) => lvlObj.steps[idx]?.san === m.san);
          if (prefixMatches && lvlObj.steps[nextMoves.length]) {
            return lvlObj.steps[nextMoves.length].san;
          }
          return null;
        })();

        if (levelNextSan) {
          setTimeout(() => {
            playMoveInWorkspace(levelNextSan, {
              skipBotReply: true,
              suppressAutoCoach: true,
              explicitBaseMoves: nextMoves,
              lessonOverride: lesson,
              routeOverride: activeRoute,
            });
          }, 300);
        } else if (bookLookup?.isOnBook && bookLookup.nextBookMoves.length > 0) {
          const opponentPick =
            bookLookup.nextBookMoves.find((n) => n.tag === 'mainline') ?? bookLookup.nextBookMoves[0];
          setTimeout(() => {
            playMoveInWorkspace(opponentPick.san, {
              skipBotReply: true,
              suppressAutoCoach: true,
              explicitBaseMoves: nextMoves,
              lessonOverride: lesson,
              routeOverride: activeRoute,
            });
          }, 260);
        } else {
          setIsBotThinking(true);
          getEngineMove(fenAfter, { skillLevel: settingsRef.current.botSkill })
            .then((botReply) =>
              playMoveInWorkspace(botReply.moveUci, {
                skipBotReply: true,
                suppressAutoCoach: true,
                explicitBaseMoves: nextMoves,
                lessonOverride: lesson,
                routeOverride: activeRoute,
              }),
            )
            .catch(() => {})
            .finally(() => setIsBotThinking(false));
        }
      } else if (
        activeRoute === 'vs-bot' &&
        !opts?.skipBotReply &&
        !probe.isGameOver() &&
        probe.turn() === (opts?.botColorOverride ?? botColorRef.current)
      ) {
        triggerBotMove(nextMoves, fenAfter, opts?.botColorOverride ?? botColorRef.current);
      }

      // Run fast move evaluation & AI Coach in parallel without blocking the board
      setIsEngineBusy(true);
      evaluateMove(effectiveBaseFen, uci, { depth: 11, isBook })
        .then((res) => {
          const evalResult = res.evaluation;
          if (evalResult.classification === 'blunder') {
            playChessSound('blunder');
          }
          setMoves((curr) =>
            curr.map((item) =>
              item.id === newNode.id ? { ...item, evaluation: evalResult } : item,
            ),
          );
          setWinPercentWhite(evalResult.winPercentAfter);
          setEvalDisplay(evalResult.evalAfter);

          if (settings.autoExplain && !opts?.suppressAutoCoach) {
            const enrichedNode: PlayedMoveNode = { ...newNode, evaluation: evalResult };
            const ctx = buildCoachContext({
              fen: fenAfter,
              historySan: newHistorySan,
              lastMoveNode: enrichedNode,
              lines: evalResult.topLines,
            });
            const prompt =
              isBook && stepNote
                ? `Explain ${played.san} in this opening/gambit.`
                : `Evaluate ${played.san} (${evalResult.classification}, ${evalResult.evalBefore} -> ${evalResult.evalAfter}; best: ${evalResult.bestMoveSan}).`;
            runCoachPrompt(prompt, { silentUserBubble: true, contextOverride: ctx });
          }
        })
        .catch(() => {
          if (settings.autoExplain && !opts?.suppressAutoCoach) {
            const ctx = buildCoachContext({
              fen: fenAfter,
              historySan: newHistorySan,
              lastMoveNode: newNode,
            });
            runCoachPrompt(`Explain ${played.san}.`, {
              silentUserBubble: true,
              contextOverride: ctx,
            });
          }
        })
        .finally(() => setIsEngineBusy(false));

      return true;
    },
    [
      activeLesson,
      buildCoachContext,
      orientation,
      route,
      runCoachPrompt,
      saveStats,
      settings.autoExplain,
      settings.botSkill,
      settings.robotAutoMove,
      triggerBotMove,
    ],
  );
  playMoveRef.current = playMoveInWorkspace;

  const speakWithActiveGm = useCallback((text: string) => {
    const prog = curriculumProgressRef.current;
    const gm = getGmCoachById(prog.selectedGmId);
    gmVoiceEngine.speak(text, gm, {
      muted: !prog.voiceEnabled || !prog.autoNarrate,
      rateMultiplier: prog.voiceRate,
    });
  }, []);

  const buildNodesFromSanSequence = useCallback(
    (lesson: OpeningLesson, sanList: string[]): PlayedMoveNode[] => {
      const probe = new Chess();
      const built: PlayedMoveNode[] = [];
      for (let i = 0; i < sanList.length; i++) {
        const fenBefore = probe.fen();
        try {
          const played = probe.move(sanList[i]);
          if (!played) break;
          const hist = built.map((m) => m.san).concat(played.san);
          const book = lookupLessonProgress(lesson, hist);
          built.push({
            id: `lvl-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
            ply: i + 1,
            moveNumber: Math.ceil((i + 1) / 2),
            color: played.color,
            san: played.san,
            uci: `${played.from}${played.to}${played.promotion ?? ''}`,
            from: played.from,
            to: played.to,
            fenBefore,
            fenAfter: probe.fen(),
            isBook: book.isOnBook,
            stepNote: book.currentNote,
          });
        } catch {
          break;
        }
      }
      return built;
    },
    [],
  );

  const markLevelLessonCompleted = useCallback(
    (lessonId: string, levelNum: LessonLevelNumber, quizTotal: number) => {
      updateCurriculumProgress((prev) => {
        const key = levelStorageKey(lessonId, levelNum);
        const existing = prev.levels[key];
        const firstTime = !existing?.lessonCompleted;
        return {
          ...prev,
          xp: firstTime ? prev.xp + 15 : prev.xp,
          levels: {
            ...prev.levels,
            [key]: {
              lessonCompleted: true,
              quizCompleted: existing?.quizCompleted ?? false,
              bestQuizScore: existing?.bestQuizScore ?? 0,
              quizTotal: existing?.quizTotal ?? quizTotal,
              stars: existing?.stars ?? 0,
              updatedAt: Date.now(),
            },
          },
        };
      });
    },
    [updateCurriculumProgress],
  );

  const loadLevelOnBoard = useCallback(
    (lesson: OpeningLesson, levelNum: LessonLevelNumber, opts?: { speakIntro?: boolean }) => {
      const curriculum = getCurriculumForLesson(lesson);
      const levelObj = curriculum.levels[levelNum - 1] ?? curriculum.levels[0];

      setActiveLevel(levelNum);
      activeLevelRef.current = levelNum;
      setQuizSession(null);
      setHintArrow(null);
      setExplainArrows([]);
      setGameReview(null);
      setOrientation(lesson.color === 'w' ? 'white' : 'black');

      let initialPly = levelObj.focusStartPly;
      if (levelObj.drillMode && lesson.color === 'b' && initialPly === 0 && levelObj.steps.length > 0) {
        initialPly = 1;
      }
      const initialNodes = buildNodesFromSanSequence(
        lesson,
        levelObj.steps.slice(0, initialPly).map((s) => s.san),
      );
      movesRef.current = initialNodes;
      viewPlyRef.current = initialNodes.length;
      setMoves(initialNodes);
      setViewPly(initialNodes.length);

      if (opts?.speakIntro !== false) {
        const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
        const introText = buildGmLevelIntroNarration(gm, lesson, levelNum, levelObj.title);
        speakWithActiveGm(introText);
      }
    },
    [buildNodesFromSanSequence, speakWithActiveGm],
  );

  const handleLessonStepForward = useCallback(() => {
    if (!activeLesson || quizSession?.active) return;
    const curriculum = getCurriculumForLesson(activeLesson);
    const levelObj = curriculum.levels[activeLevelRef.current - 1] ?? curriculum.levels[0];
    const currentVisible = movesRef.current.slice(0, viewPlyRef.current);

    let matched = 0;
    for (let i = 0; i < currentVisible.length && i < levelObj.steps.length; i++) {
      if (currentVisible[i].san === levelObj.steps[i].san) matched++;
      else break;
    }

    if (matched >= levelObj.steps.length) return;

    const step = levelObj.steps[matched];
    const nextNodes = buildNodesFromSanSequence(
      activeLesson,
      levelObj.steps.slice(0, matched + 1).map((s) => s.san),
    );
    movesRef.current = nextNodes;
    viewPlyRef.current = nextNodes.length;
    setMoves(nextNodes);
    setViewPly(nextNodes.length);
    setHintArrow(null);
    setExplainArrows([]);

    if (step.san.includes('+') || step.san.includes('#')) playChessSound('check');
    else if (step.san.includes('x')) playChessSound('capture');
    else if (step.san.startsWith('O-O')) playChessSound('castle');
    else playChessSound('move');

    const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
    const nar = buildGmStepNarration(gm, step, activeLesson, step.color === activeLesson.color);
    speakWithActiveGm(nar.spokenText);

    if (matched + 1 >= levelObj.steps.length) {
      markLevelLessonCompleted(activeLesson.id, activeLevelRef.current, levelObj.quiz.length);
    }
  }, [activeLesson, buildNodesFromSanSequence, markLevelLessonCompleted, quizSession?.active, speakWithActiveGm]);

  const handleLessonStepBackward = useCallback(() => {
    if (!activeLesson || quizSession?.active) return;
    const nextPly = Math.max(0, viewPlyRef.current - 1);
    viewPlyRef.current = nextPly;
    setViewPly(nextPly);
    setHintArrow(null);
    setExplainArrows([]);

    const curriculum = getCurriculumForLesson(activeLesson);
    const levelObj = curriculum.levels[activeLevelRef.current - 1] ?? curriculum.levels[0];
    if (nextPly > 0 && nextPly <= levelObj.steps.length) {
      const step = levelObj.steps[nextPly - 1];
      const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
      speakWithActiveGm(
        buildGmStepNarration(gm, step, activeLesson, step.color === activeLesson.color).spokenText,
      );
    }
  }, [activeLesson, quizSession?.active, speakWithActiveGm]);

  const handleJumpToLessonPly = useCallback(
    (ply: number) => {
      if (!activeLesson || quizSession?.active) return;
      const curriculum = getCurriculumForLesson(activeLesson);
      const levelObj = curriculum.levels[activeLevelRef.current - 1] ?? curriculum.levels[0];
      const clamped = Math.max(0, Math.min(levelObj.steps.length, ply));
      const nextNodes = buildNodesFromSanSequence(
        activeLesson,
        levelObj.steps.slice(0, clamped).map((s) => s.san),
      );
      movesRef.current = nextNodes;
      viewPlyRef.current = nextNodes.length;
      setMoves(nextNodes);
      setViewPly(nextNodes.length);
      setHintArrow(null);
      setExplainArrows([]);

      if (clamped > 0) {
        const step = levelObj.steps[clamped - 1];
        if (step.san.includes('x')) playChessSound('capture');
        else playChessSound('move');
        const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
        speakWithActiveGm(
          buildGmStepNarration(gm, step, activeLesson, step.color === activeLesson.color).spokenText,
        );
        if (clamped >= levelObj.steps.length) {
          markLevelLessonCompleted(activeLesson.id, activeLevelRef.current, levelObj.quiz.length);
        }
      }
    },
    [activeLesson, buildNodesFromSanSequence, markLevelLessonCompleted, quizSession?.active, speakWithActiveGm],
  );

  const handleRequestHintArrow = useCallback(() => {
    if (!activeLesson || quizSession?.active) return;
    const curriculum = getCurriculumForLesson(activeLesson);
    const levelObj = curriculum.levels[activeLevelRef.current - 1] ?? curriculum.levels[0];
    const currentVisible = movesRef.current.slice(0, viewPlyRef.current);
    let matched = 0;
    for (let i = 0; i < currentVisible.length && i < levelObj.steps.length; i++) {
      if (currentVisible[i].san === levelObj.steps[i].san) matched++;
      else break;
    }
    const next = levelObj.steps[matched];
    if (next) {
      setHintArrow({ from: next.from, to: next.to, color: 'rgba(240, 193, 92, 0.92)' });
    }
  }, [activeLesson, quizSession?.active]);

  const handleStartQuiz = useCallback(
    (levelNum: LessonLevelNumber) => {
      if (!activeLesson) return;
      const curriculum = getCurriculumForLesson(activeLesson);
      const levelObj = curriculum.levels[levelNum - 1] ?? curriculum.levels[0];
      setActiveLevel(levelNum);
      activeLevelRef.current = levelNum;
      setHintArrow(null);
      setExplainArrows([]);

      const session: QuizSessionState = {
        active: true,
        levelNumber: levelNum,
        challenges: levelObj.quiz,
        index: 0,
        status: 'asking',
        selectedOptionIndex: null,
        attemptedWrongOnCurrent: false,
        cleanSolves: 0,
        showHintArrow: false,
        finished: false,
        earnedStars: 0,
        earnedXp: 0,
      };
      setQuizSession(session);

      const first = levelObj.quiz[0];
      if (first) {
        const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
        speakWithActiveGm(buildGmQuizPromptNarration(gm, first, 0, levelObj.quiz.length));
      }
    },
    [activeLesson, speakWithActiveGm],
  );

  const finalizeQuizIfNeeded = useCallback(
    (nextState: QuizSessionState): QuizSessionState => {
      if (!activeLesson) return nextState;
      const stars = computeStars(nextState.cleanSolves, nextState.challenges.length);
      const xpGain = stars * 25 + 20;
      const key = levelStorageKey(activeLesson.id, nextState.levelNumber);

      updateCurriculumProgress((prev) => {
        const existing = prev.levels[key];
        const prevStars = existing?.stars ?? 0;
        const nextLevels = {
          ...prev.levels,
          [key]: {
            lessonCompleted: true,
            quizCompleted: true,
            bestQuizScore: Math.max(existing?.bestQuizScore ?? 0, nextState.cleanSolves),
            quizTotal: nextState.challenges.length,
            stars: Math.max(prevStars, stars) as 0 | 1 | 2 | 3,
            updatedAt: Date.now(),
          },
        };
        return {
          ...prev,
          xp: prev.xp + (existing?.quizCompleted ? (stars > prevStars ? 20 : 5) : xpGain),
          levels: nextLevels,
        };
      });

      if (stars >= 2) {
        saveStats((prev) => ({
          ...prev,
          masteredIds:
            nextState.levelNumber >= 2 && !prev.masteredIds.includes(activeLesson.id)
              ? [...prev.masteredIds, activeLesson.id]
              : prev.masteredIds,
          lineAccuracy: {
            ...prev.lineAccuracy,
            [activeLesson.id]: Math.max(
              prev.lineAccuracy[activeLesson.id] ?? 0,
              Math.round((nextState.cleanSolves / Math.max(1, nextState.challenges.length)) * 100),
            ),
          },
        }));
      }

      speakWithActiveGm(
        `Level ${nextState.levelNumber} quiz complete! You scored ${nextState.cleanSolves} out of ${nextState.challenges.length} and earned ${stars} stars.`,
      );

      return {
        ...nextState,
        finished: true,
        earnedStars: stars,
        earnedXp: xpGain,
      };
    },
    [activeLesson, saveStats, speakWithActiveGm, updateCurriculumProgress],
  );

  const handleQuizBoardMove = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (!quizSession || !quizSession.active || quizSession.finished) return false;
      const challenge = quizSession.challenges[quizSession.index];
      if (!challenge || challenge.kind !== 'play-move' || quizSession.status === 'correct') {
        return false;
      }

      const probe = new Chess(challenge.fen);
      let played = null;
      try {
        played = probe.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        played = null;
      }
      if (!played) return false;

      const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
      const accepted = [challenge.expectedSan, ...(challenge.acceptableSans ?? [])];
      if (accepted.includes(played.san)) {
        if (played.san.includes('+') || played.san.includes('#')) playChessSound('check');
        else if (played.san.includes('x')) playChessSound('capture');
        else playChessSound('move');

        const nextClean = quizSession.cleanSolves + (quizSession.attemptedWrongOnCurrent ? 0 : 1);
        setQuizSession((prev) =>
          prev
            ? {
                ...prev,
                status: 'correct',
                cleanSolves: nextClean,
              }
            : prev,
        );
        speakWithActiveGm(buildGmQuizResultNarration(gm, true, challenge.successExplanation));
        return true;
      }

      playChessSound('blunder');
      setQuizSession((prev) =>
        prev
          ? {
              ...prev,
              status: 'wrong',
              attemptedWrongOnCurrent: true,
            }
          : prev,
      );
      speakWithActiveGm(buildGmQuizResultNarration(gm, false, challenge.wrongExplanation));
      return false;
    },
    [quizSession, speakWithActiveGm],
  );

  const handleAnswerChoiceQuiz = useCallback(
    (optionIdx: number) => {
      if (!quizSession || !quizSession.active || quizSession.finished) return;
      const challenge = quizSession.challenges[quizSession.index];
      if (!challenge || challenge.kind !== 'choice' || quizSession.status === 'correct') return;

      const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
      if (optionIdx === challenge.correctIndex) {
        playChessSound('move');
        const nextClean = quizSession.cleanSolves + (quizSession.attemptedWrongOnCurrent ? 0 : 1);
        setQuizSession((prev) =>
          prev
            ? {
                ...prev,
                status: 'correct',
                selectedOptionIndex: optionIdx,
                cleanSolves: nextClean,
              }
            : prev,
        );
        speakWithActiveGm(buildGmQuizResultNarration(gm, true, challenge.successExplanation));
      } else {
        playChessSound('blunder');
        setQuizSession((prev) =>
          prev
            ? {
                ...prev,
                status: 'wrong',
                selectedOptionIndex: optionIdx,
                attemptedWrongOnCurrent: true,
              }
            : prev,
        );
        speakWithActiveGm(buildGmQuizResultNarration(gm, false, challenge.wrongExplanation));
      }
    },
    [quizSession, speakWithActiveGm],
  );

  const handleNextQuizQuestion = useCallback(() => {
    if (!quizSession) return;
    const nextIdx = quizSession.index + 1;
    if (nextIdx >= quizSession.challenges.length) {
      setQuizSession((prev) => (prev ? finalizeQuizIfNeeded(prev) : prev));
      return;
    }

    const nextChallenge = quizSession.challenges[nextIdx];
    setQuizSession((prev) =>
      prev
        ? {
            ...prev,
            index: nextIdx,
            status: 'asking',
            selectedOptionIndex: null,
            attemptedWrongOnCurrent: false,
            showHintArrow: false,
          }
        : prev,
    );
    if (nextChallenge) {
      const gm = getGmCoachById(curriculumProgressRef.current.selectedGmId);
      speakWithActiveGm(
        buildGmQuizPromptNarration(gm, nextChallenge, nextIdx, quizSession.challenges.length),
      );
    }
  }, [finalizeQuizIfNeeded, quizSession, speakWithActiveGm]);

  const openLessonOnBoard = (lesson: OpeningLesson, requestedLevel?: LessonLevelNumber) => {
    setActiveLesson(lesson);
    setShowReviewPanel(false);
    navigateTo('study-board', { lessonId: lesson.id });
    saveStats((prev) => ({ ...prev, sessionsCount: prev.sessionsCount + 1 }));

    const sum = getOpeningCompletionSummary(curriculumProgressRef.current, lesson.id);
    const defaultLevel =
      requestedLevel ??
      ([1, 2, 3, 4] as LessonLevelNumber[]).find((lvl) => !sum.levelRecords[lvl]?.quizCompleted) ??
      1;

    setCoachMessages([
      {
        id: `intro-${Date.now()}`,
        role: 'assistant',
        content: `VERDICT: ${lesson.name} (${lesson.eco}) — ${lesson.color === 'w' ? 'Play as White' : 'Play as Black'}.\nIDEA: ${lesson.summary}\nWATCH: ${lesson.trapsToKnow[0] || lesson.keyIdeas[0] || 'Keep king safety and central control in mind.'}\nNEXT: ${
          lesson.tree[0]?.san ?? 'e4'
        } — ask me any question or test variations on the board.`,
        timestamp: Date.now(),
      },
    ]);

    loadLevelOnBoard(lesson, defaultLevel, { speakIntro: true });
  };

  const resetBoard = () => {
    ++botRequestIdRef.current;
    setIsBotThinking(false);
    setExplainArrows([]);
    movesRef.current = [];
    viewPlyRef.current = 0;
    setMoves([]);
    setViewPly(0);
    setGameReview(null);
    if (route === 'vs-bot' && botColorRef.current === 'w') {
      triggerBotMove([], START_FEN, 'w');
    } else if (route === 'study-board' && settings.robotAutoMove && activeLesson?.color === 'b' && activeLesson.tree.length > 0) {
      const firstWhite = activeLesson.tree.find((n) => n.tag === 'mainline') ?? activeLesson.tree[0];
      setTimeout(() => {
        playMoveInWorkspace(firstWhite.san, {
          skipBotReply: true,
          suppressAutoCoach: true,
          explicitBaseMoves: [],
          lessonOverride: activeLesson,
          routeOverride: 'study-board',
        });
      }, 280);
    }
  };

  const handleNextBestMove = () => {
    setExplainArrows([]);
    if (lessonProgress?.isOnBook && lessonProgress.nextBookMoves[0]) {
      playMoveInWorkspace(lessonProgress.nextBookMoves[0].san);
      return;
    }
    const topUci = engineLines[0]?.pvUci[0];
    if (topUci) {
      playMoveInWorkspace(topUci);
    }
  };

  const handleRunGameReview = async (
    overrideMoves?: string[],
    label?: string,
    opts?: {
      chesscomGameId?: string;
      userColor?: 'w' | 'b';
      whiteRating?: number;
      blackRating?: number;
      result?: '1-0' | '0-1' | '1/2-1/2';
      meta?: {
        whitePlayer?: string;
        blackPlayer?: string;
        result?: string;
        openingName?: string;
      };
      autoAiSummary?: boolean;
    },
  ) => {
    const targetMoves = overrideMoves ?? moves.map((m) => m.san);
    if (targetMoves.length === 0) return;

    setIsReviewing(true);
    setReviewPanelTab('report');
    setReviewPlayersLabel(label);
    if (opts?.meta !== undefined) {
      setReviewGameMeta(opts.meta);
    }
    try {
      const result = await reviewGame(targetMoves, 13, {
        whiteRating: opts?.whiteRating,
        blackRating: opts?.blackRating,
        result: opts?.result,
      });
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
      movesRef.current = reconstructed;
      viewPlyRef.current = reconstructed.length;
      setMoves(reconstructed);
      setViewPly(reconstructed.length);

      if (opts?.chesscomGameId) {
        const wSum = result.summary.white;
        const bSum = result.summary.black;
        const userSideSum = opts.userColor === 'b' ? bSum : wSum;
        void saveChessComGameReview(opts.chesscomGameId, {
          whiteAccuracy: result.whiteAccuracy,
          blackAccuracy: result.blackAccuracy,
          analyzedAt: Date.now(),
          blunderCount: userSideSum.blunder ?? 0,
          mistakeCount: userSideSum.mistake ?? 0,
          inaccuracyCount: userSideSum.inaccuracy ?? 0,
          brilliantCount: userSideSum.brilliant ?? 0,
        }).catch(() => {});
      }

      if (opts?.autoAiSummary && reconstructed.length > 0) {
        const finalNode = reconstructed[reconstructed.length - 1];
        const ctx = buildCoachContext({
          fen: finalNode.fenAfter,
          historySan: reconstructed.map((m) => m.san),
          lastMoveNode: finalNode,
          gameReviewOverride: result,
          reviewMetaOverride: opts.meta ?? reviewGameMeta,
          userColorOverride: opts.userColor,
          modeOverride: 'review',
        });
        const sideWord = opts.userColor === 'b' ? 'Black' : 'White';
        runCoachPrompt(
          `Analyze this full game from ${sideWord}'s perspective using the Stockfish review data. Cover: 1) Overall performance & accuracy, 2) Opening phase, 3) The 2-3 most critical turning points (with move numbers and better moves), and 4) Top improvement takeaways.`,
          { silentUserBubble: true, contextOverride: ctx },
        );
      }
    } catch {
      // ignore
    } finally {
      setIsReviewing(false);
    }
  };

  const handleReviewMultiplayerGame = (movesSan: string[], playersLabel: string) => {
    setActiveLesson(null);
    setShowReviewPanel(true);
    navigateTo('study-board');
    setCoachMessages([]);
    void handleRunGameReview(movesSan, playersLabel, { autoAiSummary: true });
  };

  const handleAnalyzeChessComGame = (game: ImportedChessComGame) => {
    setActiveLesson(null);
    setShowReviewPanel(true);
    setGameReview(null);
    setExplainArrows([]);
    setCoachMessages([]);
    setOrientation(game.userColor === 'w' ? 'white' : 'black');
    navigateTo('study-board');

    // Immediately load the game moves on the board while Stockfish analyzes in the background
    const probe = new Chess();
    const initialNodes: PlayedMoveNode[] = [];
    for (let i = 0; i < game.movesSan.length; i++) {
      const fenBefore = probe.fen();
      try {
        const played = probe.move(game.movesSan[i]);
        if (!played) break;
        initialNodes.push({
          id: `cc-pre-${i + 1}`,
          ply: i + 1,
          moveNumber: Math.ceil((i + 1) / 2),
          color: played.color,
          san: played.san,
          uci: `${played.from}${played.to}${played.promotion ?? ''}`,
          from: played.from,
          to: played.to,
          fenBefore,
          fenAfter: probe.fen(),
        });
      } catch {
        break;
      }
    }
    movesRef.current = initialNodes;
    viewPlyRef.current = initialNodes.length;
    setMoves(initialNodes);
    setViewPly(initialNodes.length);

    const whiteLabel = `${game.white.username} (${game.white.rating || '?'})`;
    const blackLabel = `${game.black.username} (${game.black.rating || '?'})`;
    const resultLabel =
      game.userResult === 'win' ? 'Win' : game.userResult === 'loss' ? 'Loss' : 'Draw';
    const pgnResult: '1-0' | '0-1' | '1/2-1/2' =
      game.userResult === 'draw'
        ? '1/2-1/2'
        : (game.userResult === 'win' && game.userColor === 'w') ||
            (game.userResult === 'loss' && game.userColor === 'b')
          ? '1-0'
          : '0-1';

    void handleRunGameReview(game.movesSan, `${whiteLabel} vs ${blackLabel}`, {
      chesscomGameId: game.id,
      userColor: game.userColor,
      whiteRating: game.white.rating || undefined,
      blackRating: game.black.rating || undefined,
      result: pgnResult,
      meta: {
        whitePlayer: whiteLabel,
        blackPlayer: blackLabel,
        result: `${resultLabel} for ${game.userColor === 'w' ? 'White' : 'Black'}`,
        openingName: game.eco ? `${game.eco} · ${game.openingName}` : game.openingName,
      },
      autoAiSummary: true,
    });
  };

  const isQuizBoardActive = Boolean(
    route === 'study-board' &&
      activeLesson &&
      !showReviewPanel &&
      quizSession?.active &&
      !quizSession.finished,
  );
  const activeQuizChallenge = isQuizBoardActive
    ? quizSession!.challenges[quizSession!.index] ?? null
    : null;

  const boardArrows = useMemo<BoardArrow[]>(() => {
    if (isQuizBoardActive && activeQuizChallenge) {
      if (
        activeQuizChallenge.kind === 'play-move' &&
        (quizSession?.status === 'correct' || quizSession?.showHintArrow)
      ) {
        return [
          {
            from: activeQuizChallenge.fromSquare,
            to: activeQuizChallenge.toSquare,
            color:
              quizSession?.status === 'correct'
                ? 'rgba(129, 182, 76, 0.92)'
                : 'rgba(240, 193, 92, 0.9)',
          },
        ];
      }
      return [];
    }

    if (hintArrow) return [hintArrow];
    if (explainArrows.length > 0) return explainArrows;
    if (!settings.showBestArrow) return [];
    const arrows: BoardArrow[] = [];
    const topMove = engineLines[0]?.pvUci[0];
    if (topMove && topMove.length >= 4) {
      arrows.push({
        from: topMove.slice(0, 2),
        to: topMove.slice(2, 4),
        color: 'rgba(129, 182, 76, 0.78)',
      });
    }
    if (lessonProgress?.isOnBook && lessonProgress.nextBookMoves[0]) {
      const probe = new Chess(currentFen);
      try {
        const m = probe.move(lessonProgress.nextBookMoves[0].san);
        if (m && `${m.from}${m.to}` !== topMove?.slice(0, 4)) {
          arrows.push({
            from: m.from,
            to: m.to,
            color: 'rgba(240, 193, 92, 0.82)',
          });
        }
      } catch {
        // ignore
      }
    }
    return arrows;
  }, [
    activeQuizChallenge,
    currentFen,
    engineLines,
    explainArrows,
    hintArrow,
    isQuizBoardActive,
    lessonProgress,
    quizSession?.showHintArrow,
    quizSession?.status,
    settings.showBestArrow,
  ]);

  const isGambitLesson = activeLesson?.category === 'gambit';
  const currentTitle = activeLesson
    ? activeLesson.name
    : recognizedOpening
      ? recognizedOpening.name
      : 'Analysis';
  const currentEco = activeLesson?.eco ?? recognizedOpening?.eco ?? '';

  const navItems: Array<{ route: PageRoute; label: string; icon: typeof GraduationCap }> = [
    { route: 'openings-list', label: 'Openings Coach', icon: GraduationCap },
    { route: 'gambits-list', label: 'Gambits Lab', icon: Zap },
    { route: 'repertoire', label: 'My Repertoire', icon: Bookmark },
    { route: 'chesscom-games', label: 'Chess.com Account', icon: Trophy },
    { route: 'vs-bot', label: 'Play vs Bot', icon: Swords },
    { route: 'board-editor', label: 'Board Editor', icon: Grid3x3 },
    { route: 'friends', label: 'Play with Friends', icon: Users },
    { route: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  const handleNavClick = (target: PageRoute) => {
    setMenuOpen(false);
    setShowReviewPanel(false);
    navigateTo(target);
    if (target === 'vs-bot' && !botSessionRef.current.active && route !== 'vs-bot') {
      ++botRequestIdRef.current;
      setIsBotThinking(false);
      setActiveLesson(null);
      movesRef.current = [];
      viewPlyRef.current = 0;
      setMoves([]);
      setViewPly(0);
      botColorRef.current = 'b';
      setBotColor('b');
      setOrientation('white');
      setCoachMessages([]);
    }
  };

  const activeGmCoach = getGmCoachById(curriculumProgress.selectedGmId);

  const handleSelectGmCoach = useCallback(
    (gmId: GmCoachId) => {
      updateCurriculumProgress((prev) => ({ ...prev, selectedGmId: gmId }));
      const nextGm = getGmCoachById(gmId);
      if (curriculumProgressRef.current.voiceEnabled) {
        gmVoiceEngine.speak(
          `${nextGm.name} ready. ${nextGm.tagline}`,
          nextGm,
          { muted: false, rateMultiplier: curriculumProgressRef.current.voiceRate },
        );
      }
    },
    [updateCurriculumProgress],
  );

  return (
    <div
      className={`min-h-screen flex bg-[var(--bg-surface)] text-[var(--text-primary)] ${
        isSingleScreenRoute ? 'lg:h-screen lg:overflow-hidden' : ''
      }`}
    >
      {/* Persistent Chess.com-style Desktop Left Navigation Rail */}
      <aside
        aria-label="Primary sidebar"
        className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-[var(--bg-container-lowest)] border-r border-[var(--border-subtle)] p-3.5 justify-between gap-4 z-30"
      >
        <div className="flex flex-col gap-4 min-h-0">
          <button
            type="button"
            onClick={() => handleNavClick('openings-list')}
            className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left hover:bg-[var(--bg-container-low)] transition"
          >
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] flex items-center justify-center shadow-sm shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                <path d="M19 22H5v-2h14v2M17.16 8.26A4.96 4.96 0 0 0 19 4.5C19 3.12 17.88 2 16.5 2c-.78 0-1.5.36-1.97.96L12.5 5.2 9.2 4.5C7.17 4.07 5.2 5.62 5.2 7.7c0 1.4.93 2.63 2.26 3.01l2.04.58-3.03 5.25C6.16 17.07 6.54 17.75 7.15 17.75H17.5c.6 0 1.07-.52.99-1.12l-.68-5.15c-.12-.89-.15-2.28-.65-3.22Z" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="font-headline text-base font-extrabold tracking-tight text-[var(--text-primary)] leading-none">
                GambitAI
              </div>
              <div className="text-[11px] font-semibold text-[var(--accent-primary)] mt-1">
                Chess Academy
              </div>
            </div>
          </button>

          <nav className="flex flex-col gap-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                route === item.route ||
                (route === 'study-board' &&
                  ((isGambitLesson && item.route === 'gambits-list') ||
                    (!isGambitLesson && item.route === 'openings-list')));

              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNavClick(item.route)}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[var(--bg-container-high)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-container-low)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[var(--accent-primary)]"
                    />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2.5 pt-3 border-t border-[var(--border-subtle)]">
          {/* Active GM Coach Rail Card */}
          <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-2">
            <GmAvatar gmId={activeGmCoach.id} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Active GM Coach
              </div>
              <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                {activeGmCoach.name}
              </div>
            </div>
            <span className="font-mono text-[11px] font-bold text-[var(--accent-secondary)] tabular-nums">
              {curriculumProgress.xp}XP
            </span>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className="w-full flex items-center gap-2.5 rounded-lg bg-[var(--bg-container)] border border-[var(--border-subtle)] p-2 text-left hover:border-[var(--accent-primary)] transition"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-8 w-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-[var(--bg-container-highest)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                  <UserIcon className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {user.name}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  {user.chesscom ? `@${user.chesscom.username}` : user.email}
                </div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] py-2 text-xs font-bold hover:opacity-95 transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In / Google</span>
            </button>
          )}
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-0">
      {/* Compact Top Bar */}
      <header className="h-12 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-3 md:px-5 flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition"
          >
            <Menu className="h-5 w-5" />
          </button>

          {route === 'study-board' && activeLesson && (
            <button
              type="button"
              onClick={() => navigateTo(isGambitLesson ? 'gambits-list' : 'openings-list')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-[var(--bg-container)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{isGambitLesson ? 'Gambits' : 'Openings'}</span>
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <span className="font-headline text-base font-bold text-[var(--text-primary)] truncate">
              {route === 'openings-list'
                ? 'Openings'
                : route === 'gambits-list'
                  ? 'Gambits'
                  : route === 'repertoire'
                    ? 'My Repertoire'
                    : route === 'chesscom-games'
                      ? 'Chess.com Account'
                      : route === 'friends'
                      ? 'Play with Friends'
                      : route === 'settings'
                        ? 'Settings'
                        : route === 'vs-bot'
                          ? 'Play vs Bot'
                          : route === 'board-editor'
                            ? 'Board Editor'
                            : currentTitle}
            </span>
            {route === 'study-board' && currentEco && (
              <span
                className={`hidden sm:inline-block px-2 py-0.5 rounded-sm font-mono text-[11px] font-semibold ${
                  isGambitLesson
                    ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                    : 'bg-[var(--bg-container-high)] text-[var(--accent-primary)]'
                }`}
              >
                {currentEco}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Play White / Play Black switch on board pages */}
          {isBoardRoute && (
            <div className="inline-flex rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] p-0.5 gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (route === 'vs-bot') {
                    switchVsBotSide('w');
                  } else {
                    setOrientation('white');
                  }
                }}
                className={`px-2.5 py-1 rounded-sm text-xs font-semibold transition ${
                  (route === 'vs-bot' ? botColor === 'b' : orientation === 'white')
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Play White
              </button>
              <button
                type="button"
                onClick={() => {
                  if (route === 'vs-bot') {
                    switchVsBotSide('b');
                  } else {
                    setOrientation('black');
                  }
                }}
                className={`px-2.5 py-1 rounded-sm text-xs font-semibold transition ${
                  (route === 'vs-bot' ? botColor === 'w' : orientation === 'black')
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Play Black
              </button>
            </div>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-container)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition"
              title={user.chesscom ? `Connected: @${user.chesscom.username}` : 'Account & Settings'}
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              )}
              <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
              {user.chesscom && (
                <span className="hidden md:inline rounded bg-[var(--bg-container-highest)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-primary)]">
                  @{user.chesscom.username}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3 py-1 text-xs font-semibold hover:opacity-90 transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Slide-out Left Options Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Navigation menu"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[var(--bg-container-low)] border-r border-[var(--border-subtle)] p-4 flex flex-col gap-5 transform transition-transform duration-200 ease-out ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M19 22H5v-2h14v2M17.16 8.26A4.96 4.96 0 0 0 19 4.5C19 3.12 17.88 2 16.5 2c-.78 0-1.5.36-1.97.96L12.5 5.2 9.2 4.5C7.17 4.07 5.2 5.62 5.2 7.7c0 1.4.93 2.63 2.26 3.01l2.04.58-3.03 5.25C6.16 17.07 6.54 17.75 7.15 17.75H17.5c.6 0 1.07-.52.99-1.12l-.68-5.15c-.12-.89-.15-2.28-.65-3.22Z" />
              </svg>
            </div>
            <span className="font-headline text-lg font-extrabold text-[var(--text-primary)]">
              GambitAI
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded text-[var(--text-secondary)] hover:bg-[var(--bg-container)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              route === item.route ||
              (route === 'study-board' &&
                ((isGambitLesson && item.route === 'gambits-list') ||
                  (!isGambitLesson && item.route === 'openings-list')));

            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded text-left text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[var(--bg-container-high)] text-[var(--accent-primary)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-container)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 border-t border-[var(--border-subtle)]">
          {user ? (
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className="w-full flex items-center gap-2.5 rounded-lg bg-[var(--bg-container)] border border-[var(--border-subtle)] p-2.5 text-left hover:border-[var(--accent-primary)] transition"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-8 w-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-[var(--bg-container-highest)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                  <UserIcon className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {user.name}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  {user.chesscom ? `@${user.chesscom.username}` : user.email}
                </div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openAuthModal('login');
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] py-2 text-xs font-semibold hover:opacity-90 transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In / Google</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={`flex-1 min-h-0 ${
          isSingleScreenRoute ? 'p-3 lg:overflow-hidden' : 'p-4 md:p-6'
        }`}
      >
        {route === 'openings-list' && (
          <CatalogListPage
            kind="openings"
            progress={curriculumProgress}
            onSelectGm={handleSelectGmCoach}
            onSelect={openLessonOnBoard}
          />
        )}

        {route === 'gambits-list' && (
          <CatalogListPage
            kind="gambits"
            progress={curriculumProgress}
            onSelectGm={handleSelectGmCoach}
            onSelect={openLessonOnBoard}
          />
        )}

        {route === 'repertoire' && (
          <MyRepertoire
            stats={repertoireStats}
            curriculumProgress={curriculumProgress}
            onPracticeLesson={(lesson, lvl) => openLessonOnBoard(lesson, lvl)}
          />
        )}

        {route === 'chesscom-games' && (
          <ChessComGamesPage onAnalyzeGame={handleAnalyzeChessComGame} />
        )}

        {route === 'settings' && (
          <SettingsPage settings={settings} onChange={updateSettings} />
        )}

        {route === 'board-editor' && (
          <BoardEditorPage
            boardTheme={settings.boardTheme}
            showSuggestingArrows={settings.showBestArrow}
          />
        )}

        {route === 'friends' && (
          <PlayWithFriends
            initialRoomCode={initialRoomParam}
            boardTheme={settings.boardTheme}
            onReviewGame={handleReviewMultiplayerGame}
          />
        )}

        {isBoardRoute && (
          <div className="mx-auto max-w-[1440px] h-full grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT STAGE: Single-Screen Board (no bottom explanation) */}
            <section
              aria-label="Chessboard"
              className="lg:col-span-7 flex flex-col justify-between gap-2 min-h-0"
            >
              {/* Top Opponent Bar */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)] shrink-0" />
                  <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {route === 'vs-bot'
                      ? (() => {
                          const tier = getBotStrengthTier(settings.botSkill);
                          return `Bot (${botColor === 'w' ? 'White' : 'Black'} · ${tier.elo} · ~${tier.accuracy}% Acc)`;
                        })()
                      : showReviewPanel && reviewGameMeta
                        ? orientation === 'white'
                          ? reviewGameMeta.blackPlayer || 'Opponent (Black)'
                          : reviewGameMeta.whitePlayer || 'Opponent (White)'
                        : `Opponent (${orientation === 'white' ? 'Black' : 'White'})`}
                  </span>
                  {route === 'vs-bot' && botSession.active && (
                    <span className="px-2 py-0.5 rounded-sm bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-[11px] font-semibold truncate max-w-[180px]">
                      {botSession.openingName ? `Session · ${botSession.openingName}` : 'Session Active'}
                    </span>
                  )}
                  {isBotThinking && (
                    <span className="text-xs text-[var(--accent-primary)] animate-pulse">
                      thinking...
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {route === 'vs-bot' &&
                    (!botSession.active ? (
                      <button
                        type="button"
                        onClick={handleStartBotSession}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] text-xs font-semibold hover:opacity-90 transition"
                        title="Start a training session where AI remembers your opening & rules"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Start Session</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStopBotSession}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/15 text-rose-400 border border-rose-500/40 text-xs font-semibold hover:bg-rose-500/25 transition"
                        title="Stop session and reset AI memory"
                      >
                        <SquareIcon className="h-3 w-3 fill-current" />
                        <span>Stop Session</span>
                      </button>
                    ))}

                  <span className="font-mono text-xs font-semibold tabular-nums px-2 py-0.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
                    {isQuizBoardActive ? 'QUIZ' : evalDisplay}
                  </span>
                </div>
              </div>

              {/* EvalBar + Board + Lost Pieces */}
              <div className="flex-1 min-h-0 flex items-center justify-center gap-2">
                <div className="h-full max-h-[540px] py-0.5">
                  <EvalBar
                    winPercentWhite={isQuizBoardActive ? 50 : winPercentWhite}
                    evalDisplay={isQuizBoardActive ? '?' : evalDisplay}
                    flipped={(activeQuizChallenge ? activeQuizChallenge.orientation : orientation) === 'black'}
                    isEvaluating={isQuizBoardActive ? false : isEngineBusy || isBotThinking}
                  />
                </div>
                <div className="flex-1 max-w-[540px]">
                  <ChessWorkspaceBoard
                    fen={activeQuizChallenge ? activeQuizChallenge.fen : currentFen}
                    orientation={activeQuizChallenge ? activeQuizChallenge.orientation : orientation}
                    boardTheme={settings.boardTheme}
                    interactive={
                      isQuizBoardActive
                        ? activeQuizChallenge?.kind === 'play-move' && quizSession?.status !== 'correct'
                        : route === 'vs-bot'
                          ? !isBotThinking && currentTurn !== botColor
                          : true
                    }
                    allowedTurn={
                      isQuizBoardActive && activeQuizChallenge
                        ? new Chess(activeQuizChallenge.fen).turn()
                        : route === 'vs-bot'
                          ? botColor === 'b'
                            ? 'w'
                            : 'b'
                          : 'both'
                    }
                    lastMove={
                      isQuizBoardActive
                        ? null
                        : lastVisibleMove
                          ? {
                              from: lastVisibleMove.from,
                              to: lastVisibleMove.to,
                              classification: lastVisibleMove.evaluation?.classification,
                            }
                          : null
                    }
                    arrows={boardArrows}
                    onMove={(from, to, promotion) => {
                      if (isQuizBoardActive) {
                        return handleQuizBoardMove(from, to, promotion);
                      }
                      setExplainArrows([]);
                      setHintArrow(null);
                      return playMoveInWorkspace({ from, to, promotion });
                    }}
                  />
                </div>
                <div className="h-full max-h-[540px] py-0.5">
                  <CapturedPiecesPanel
                    fen={activeQuizChallenge ? activeQuizChallenge.fen : currentFen}
                    orientation={activeQuizChallenge ? activeQuizChallenge.orientation : orientation}
                  />
                </div>
              </div>

              {/* Bottom Player Bar */}
              <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
                  <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {showReviewPanel && reviewGameMeta
                      ? orientation === 'white'
                        ? reviewGameMeta.whitePlayer || 'You (White)'
                        : reviewGameMeta.blackPlayer || 'You (Black)'
                      : `You (${route === 'vs-bot' ? (botColor === 'b' ? 'White' : 'Black') : orientation === 'white' ? 'White' : 'Black'})`}
                  </span>
                </div>
                {explainArrows.length > 0 && (
                  <div className="flex items-center gap-2 rounded bg-[var(--bg-container-high)] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      Yours
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                      <span className="w-2 h-2 rounded-full bg-rose-400" />
                      Opponent
                    </span>
                    <button
                      type="button"
                      onClick={() => setExplainArrows([])}
                      className="ml-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      title="Hide explanation lines"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                  aria-label="Flip board orientation"
                  className="inline-flex items-center justify-center w-8 h-8 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition shrink-0"
                >
                  <ArrowUpDown className="h-4 w-4" />
                </button>
              </div>

              {/* Compact Playback & Single-Row Move Strip */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setExplainArrows([]);
                      setViewPly(0);
                    }}
                    disabled={viewPly === 0}
                    className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                    title="Start"
                  >
                    <ChevronFirst className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExplainArrows([]);
                      setViewPly((p) => Math.max(0, p - 1));
                    }}
                    disabled={viewPly === 0}
                    className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                    title="Previous"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextBestMove}
                    className="px-2.5 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 font-semibold text-xs inline-flex items-center gap-1 transition"
                  >
                    <span>Next Best Move</span>
                    <Play className="h-3 w-3 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExplainArrows([]);
                      setViewPly((p) => Math.min(moves.length, p + 1));
                    }}
                    disabled={viewPly >= moves.length}
                    className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                    title="Next"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExplainArrows([]);
                      setViewPly(moves.length);
                    }}
                    disabled={viewPly >= moves.length}
                    className="p-1.5 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-30"
                    title="Latest"
                  >
                    <ChevronLast className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={resetBoard}
                    className="px-2 py-1 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>

                {/* Single-line horizontally scrollable move pills */}
                <div className="flex-1 min-w-[140px] flex items-center gap-1 overflow-x-auto font-mono text-xs whitespace-nowrap">
                  {moves.map((m) => {
                    const active = viewPly === m.ply;
                    const meta = m.evaluation ? CLASSIFICATION_META[m.evaluation.classification] : null;
                    return (
                      <button
                        key={m.id}
                        onClick={() => {
                          setExplainArrows([]);
                          setViewPly(m.ply);
                        }}
                        className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm border transition ${
                          active
                            ? 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)] border-[var(--accent-primary)] font-bold'
                            : 'bg-[var(--bg-container-high)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        <span>
                          {m.color === 'w' ? `${m.moveNumber}.` : ''}
                          {m.san}
                        </span>
                        {meta && <span className={`text-[10px] ${meta.textClass}`}>{meta.symbol}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* RIGHT STAGE: Tabbed Game Review Report & AI Coach */}
            <div className="lg:col-span-5 flex flex-col gap-2.5 min-h-[520px] lg:h-full lg:min-h-0">
              {showReviewPanel && (
                <div className="shrink-0 grid grid-cols-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setReviewPanelTab('report')}
                    className={`rounded-md py-1.5 text-xs font-semibold transition ${
                      reviewPanelTab === 'report'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Game Review Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewPanelTab('coach')}
                    className={`rounded-md py-1.5 text-xs font-semibold transition ${
                      reviewPanelTab === 'coach'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    AI Coach Chat
                  </button>
                </div>
              )}

              {showReviewPanel && reviewPanelTab === 'report' ? (
                <div className="flex-1 min-h-0">
                  <GameReviewPanel
                    review={gameReview}
                    isReviewing={isReviewing}
                    playersLabel={reviewPlayersLabel}
                    whiteName={reviewGameMeta?.whitePlayer || 'White'}
                    blackName={reviewGameMeta?.blackPlayer || 'Black'}
                    activePly={viewPly}
                    onSelectPly={(ply) => {
                      setExplainArrows([]);
                      setViewPly(ply);
                    }}
                    onStartReview={() => handleRunGameReview()}
                    hasMoves={moves.length > 0}
                    aiSummaryText={
                      coachMessages.find((m) => m.role === 'assistant')?.content
                    }
                    isAiStreaming={isCoachStreaming}
                    onOpenAiChat={() => setReviewPanelTab('coach')}
                    onAskAiAboutMove={(ply) => {
                      const targetNode = moves.find((m) => m.ply === ply);
                      if (!targetNode) return;
                      setReviewPanelTab('coach');
                      const ctx = buildCoachContext({
                        fen: targetNode.fenAfter,
                        historySan: moves.slice(0, ply).map((m) => m.san),
                        lastMoveNode: targetNode,
                        lines: targetNode.evaluation?.topLines ?? engineLines,
                        modeOverride: 'review',
                      });
                      const ev = targetNode.evaluation;
                      runCoachPrompt(
                        `Explain move ${targetNode.moveNumber}${targetNode.color === 'b' ? '...' : '.'}${targetNode.san}${
                          ev
                            ? ` (${ev.classification}, ${ev.evalBefore} -> ${ev.evalAfter}; engine best: ${ev.bestMoveSan})`
                            : ''
                        } and show the key threats and lines on the board.`,
                        { contextOverride: ctx },
                      );
                    }}
                  />
                </div>
              ) : route === 'study-board' && activeLesson ? (
                <div className="flex-1 min-h-0">
                  <OpeningLessonStudio
                    lesson={activeLesson}
                    progress={curriculumProgress}
                    activeLevel={activeLevel}
                    currentStepCount={viewPly}
                    currentMovesSan={visibleMoves.map((m) => m.san)}
                    quizSession={quizSession}
                    onSelectGm={handleSelectGmCoach}
                    onUpdateVoiceSettings={(patch) => {
                      updateCurriculumProgress((prev) => ({ ...prev, ...patch }));
                    }}
                    onSelectLevel={(lvl) => loadLevelOnBoard(activeLesson, lvl, { speakIntro: true })}
                    onStepForward={handleLessonStepForward}
                    onStepBackward={handleLessonStepBackward}
                    onJumpToPly={handleJumpToLessonPly}
                    onReplayLevel={() => loadLevelOnBoard(activeLesson, activeLevel, { speakIntro: true })}
                    onRequestHintArrow={handleRequestHintArrow}
                    onStartQuiz={handleStartQuiz}
                    onExitQuiz={() => {
                      setQuizSession(null);
                      gmVoiceEngine.stop();
                    }}
                    onAnswerChoiceQuiz={handleAnswerChoiceQuiz}
                    onNextQuizQuestion={handleNextQuizQuestion}
                    onToggleQuizHint={() =>
                      setQuizSession((prev) =>
                        prev ? { ...prev, showHintArrow: !prev.showHintArrow } : prev,
                      )
                    }
                    onPlayBranchMoves={(pathSan) => {
                      const nodes = buildNodesFromSanSequence(activeLesson, pathSan);
                      movesRef.current = nodes;
                      viewPlyRef.current = nodes.length;
                      setMoves(nodes);
                      setViewPly(nodes.length);
                      setHintArrow(null);
                      setExplainArrows([]);
                      const lastNode = nodes[nodes.length - 1];
                      if (lastNode?.stepNote) {
                        speakWithActiveGm(`${lastNode.san}. ${lastNode.stepNote}`);
                      }
                    }}
                    coachMessages={coachMessages}
                    isCoachStreaming={isCoachStreaming}
                    onSendCoachMessage={(text) => runCoachPrompt(text)}
                    onStopCoachStream={() => {
                      coachAbortRef.current?.abort();
                      setIsCoachStreaming(false);
                    }}
                    onPlaySuggestedMove={(uciOrSan) => {
                      setExplainArrows([]);
                      playMoveInWorkspace(uciOrSan);
                    }}
                    lastEvaluation={lastVisibleMove?.evaluation ?? null}
                    engineLines={engineLines}
                    isEngineBusy={isEngineBusy}
                    isOnBook={lessonProgress?.isOnBook}
                  />
                </div>
              ) : (
                <div className="flex-1 min-h-0">
                  <AiCoachPanel
                    messages={coachMessages}
                    isStreaming={isCoachStreaming}
                    onSendMessage={(text) => runCoachPrompt(text)}
                    onStopStream={() => {
                      coachAbortRef.current?.abort();
                      setIsCoachStreaming(false);
                    }}
                    onPlaySuggestedMove={(uciOrSan) => {
                      setExplainArrows([]);
                      playMoveInWorkspace(uciOrSan);
                    }}
                    lastEvaluation={lastVisibleMove?.evaluation ?? null}
                    engineLines={engineLines}
                    isEngineBusy={isEngineBusy}
                    openingLabel={
                      route === 'vs-bot'
                        ? (() => {
                            const tier = getBotStrengthTier(settings.botSkill);
                            return `${tier.label} (${tier.elo} · ~${tier.accuracy}% Acc)`;
                          })()
                        : currentEco
                          ? `${currentTitle} · ${currentEco}`
                          : currentTitle
                    }
                    isOnBook={activeLesson ? lessonProgress?.isOnBook : Boolean(recognizedOpening)}
                    isGambitMode={isGambitLesson}
                    moveCountLabel={moves.length > 0 ? `${viewPly}/${moves.length}` : undefined}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      </div>
      <AuthModal />
    </div>
  );
}

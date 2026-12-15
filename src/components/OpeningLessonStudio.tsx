import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GM_COACHES,
  buildGmLevelIntroNarration,
  buildGmQuizPromptNarration,
  buildGmQuizResultNarration,
  buildGmStepNarration,
  getGmCoachById,
} from '../data/gmCoaches';
import {
  getCurriculumForLesson,
  getOpeningCompletionSummary,
  levelStorageKey,
} from '../data/openingCurriculum';
import { gmVoiceEngine, type VoiceStateSnapshot } from '../utils/gmVoice';
import { GmAvatar } from './GmAvatar';
import { AiCoachPanel } from './AiCoachPanel';
import type {
  CoachMessage,
  CurriculumProgressState,
  EngineLine,
  GmCoachId,
  LessonLevelNumber,
  MoveEvalResult,
  OpeningLesson,
  OpeningMoveNode,
  QuizChallenge,
} from '../types/chess';

export interface QuizSessionState {
  active: boolean;
  levelNumber: LessonLevelNumber;
  challenges: QuizChallenge[];
  index: number;
  status: 'asking' | 'correct' | 'wrong';
  selectedOptionIndex: number | null;
  attemptedWrongOnCurrent: boolean;
  cleanSolves: number;
  showHintArrow: boolean;
  finished: boolean;
  earnedStars: 0 | 1 | 2 | 3;
  earnedXp: number;
}

interface OpeningLessonStudioProps {
  lesson: OpeningLesson;
  progress: CurriculumProgressState;
  activeLevel: LessonLevelNumber;
  currentStepCount: number;
  currentMovesSan: string[];
  quizSession: QuizSessionState | null;
  onSelectGm: (gmId: GmCoachId) => void;
  onUpdateVoiceSettings: (patch: Partial<Pick<CurriculumProgressState, 'voiceEnabled' | 'autoNarrate' | 'voiceRate'>>) => void;
  onSelectLevel: (level: LessonLevelNumber) => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onJumpToPly: (ply: number) => void;
  onReplayLevel: () => void;
  onRequestHintArrow: () => void;
  onStartQuiz: (level: LessonLevelNumber) => void;
  onExitQuiz: () => void;
  onAnswerChoiceQuiz: (optionIdx: number) => void;
  onNextQuizQuestion: () => void;
  onToggleQuizHint: () => void;
  onPlayBranchMoves: (movesSan: string[]) => void;
  // AI Coach tab props
  coachMessages: CoachMessage[];
  isCoachStreaming: boolean;
  onSendCoachMessage: (text: string) => void;
  onStopCoachStream: () => void;
  onPlaySuggestedMove: (uciOrSan: string) => void;
  lastEvaluation?: MoveEvalResult | null;
  engineLines: EngineLine[];
  isEngineBusy: boolean;
  isOnBook?: boolean;
}

type StudioTab = 'lesson' | 'ai' | 'syllabus';

function TreeBranchList({
  nodes,
  prefixSan,
  depth,
  onSelectPath,
}: {
  nodes: OpeningMoveNode[];
  prefixSan: string[];
  depth: number;
  onSelectPath: (path: string[]) => void;
}) {
  if (!nodes || nodes.length === 0) return null;

  return (
    <div className={depth > 0 ? 'ml-3 pl-2.5 border-l border-[var(--border-subtle)] space-y-1' : 'space-y-1.5'}>
      {nodes.map((node, idx) => {
        const nextPath = [...prefixSan, node.san];
        const moveNum = Math.ceil(nextPath.length / 2);
        const isWhite = nextPath.length % 2 === 1;
        const label = `${isWhite ? `${moveNum}.` : `${moveNum}...`} ${node.san}`;
        const tagStyle =
          node.tag === 'refutation'
            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
            : node.tag === 'trap'
              ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
              : node.tag === 'sideline'
                ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)] border-[var(--accent-secondary)]/40'
                : 'bg-[var(--bg-container-high)] text-[var(--text-primary)] border-[var(--border-subtle)]';

        return (
          <div key={`${nextPath.join('-')}-${idx}`} className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectPath(nextPath)}
              className="w-full text-left flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-[var(--bg-container-high)] transition group"
            >
              <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold border ${tagStyle}`}>
                {label}
              </span>
              <span className="text-xs leading-snug text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                {node.note}
              </span>
            </button>
            {node.children && node.children.length > 0 && (
              <TreeBranchList
                nodes={node.children}
                prefixSan={nextPath}
                depth={depth + 1}
                onSelectPath={onSelectPath}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function OpeningLessonStudio({
  lesson,
  progress,
  activeLevel,
  currentStepCount,
  currentMovesSan,
  quizSession,
  onSelectGm,
  onUpdateVoiceSettings,
  onSelectLevel,
  onStepForward,
  onStepBackward,
  onJumpToPly,
  onReplayLevel,
  onRequestHintArrow,
  onStartQuiz,
  onExitQuiz,
  onAnswerChoiceQuiz,
  onNextQuizQuestion,
  onToggleQuizHint,
  onPlayBranchMoves,
  coachMessages,
  isCoachStreaming,
  onSendCoachMessage,
  onStopCoachStream,
  onPlaySuggestedMove,
  lastEvaluation,
  engineLines,
  isEngineBusy,
  isOnBook,
}: OpeningLessonStudioProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('lesson');
  const [gmPickerOpen, setGmPickerOpen] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceStateSnapshot>(() => gmVoiceEngine.getSnapshot());

  useEffect(() => {
    return gmVoiceEngine.subscribe(setVoiceState);
  }, []);

  const curriculum = useMemo(() => getCurriculumForLesson(lesson), [lesson]);
  const levelObj = curriculum.levels[activeLevel - 1] ?? curriculum.levels[0];
  const gm = getGmCoachById(progress.selectedGmId);
  const summary = useMemo(() => getOpeningCompletionSummary(progress, lesson.id), [progress, lesson.id]);

  // Check if current board move history matches the active level's prefix
  const matchedStepsCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < currentStepCount && i < levelObj.steps.length; i++) {
      if (currentMovesSan[i] === levelObj.steps[i].san) count++;
      else break;
    }
    return count;
  }, [currentMovesSan, currentStepCount, levelObj.steps]);

  const activeStep =
    matchedStepsCount > 0 && matchedStepsCount <= levelObj.steps.length
      ? levelObj.steps[matchedStepsCount - 1]
      : null;

  const nextStep =
    matchedStepsCount < levelObj.steps.length ? levelObj.steps[matchedStepsCount] : null;

  const isLevelWalkthroughComplete = matchedStepsCount >= levelObj.steps.length;
  const levelRecord = progress.levels[levelStorageKey(lesson.id, activeLevel)];

  // Stop autoplay if level completes, quiz starts, or lesson changes
  useEffect(() => {
    if (isLevelWalkthroughComplete || quizSession?.active) {
      setIsAutoPlaying(false);
    }
  }, [isLevelWalkthroughComplete, quizSession?.active]);

  useEffect(() => {
    setIsAutoPlaying(false);
  }, [lesson.id, activeLevel]);

  useEffect(() => {
    if (!isAutoPlaying || isLevelWalkthroughComplete || quizSession?.active) return;
    const timer = window.setInterval(() => {
      onStepForward();
    }, progress.voiceEnabled && progress.autoNarrate ? 3400 : 1700);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, isLevelWalkthroughComplete, quizSession?.active, onStepForward, progress.voiceEnabled, progress.autoNarrate]);

  // Build current GM speech display text
  const currentDialogue = useMemo(() => {
    if (activeStep) {
      return buildGmStepNarration(gm, activeStep, lesson, activeStep.color === lesson.color);
    }
    return {
      headline: `Level ${levelObj.level}: ${levelObj.title}`,
      badgeText: gm.specialty,
      spokenText: buildGmLevelIntroNarration(gm, lesson, levelObj.level, levelObj.title),
    };
  }, [activeStep, gm, lesson, levelObj]);

  const handleToggleMute = () => {
    const nextEnabled = !progress.voiceEnabled;
    onUpdateVoiceSettings({ voiceEnabled: nextEnabled });
    if (!nextEnabled) {
      gmVoiceEngine.stop();
    } else if (quizSession?.active && !quizSession.finished) {
      const q = quizSession.challenges[quizSession.index];
      if (q) {
        gmVoiceEngine.speak(
          buildGmQuizPromptNarration(gm, q, quizSession.index, quizSession.challenges.length),
          gm,
          { muted: false, rateMultiplier: progress.voiceRate },
        );
      }
    } else {
      gmVoiceEngine.speak(currentDialogue.spokenText, gm, {
        muted: false,
        rateMultiplier: progress.voiceRate,
      });
    }
  };

  const handleReplaySpeech = () => {
    if (quizSession?.active && !quizSession.finished) {
      const q = quizSession.challenges[quizSession.index];
      if (q) {
        const text =
          quizSession.status === 'correct'
            ? buildGmQuizResultNarration(gm, true, q.successExplanation)
            : quizSession.status === 'wrong'
              ? buildGmQuizResultNarration(gm, false, q.wrongExplanation)
              : buildGmQuizPromptNarration(gm, q, quizSession.index, quizSession.challenges.length);
        gmVoiceEngine.speak(text, gm, { muted: false, rateMultiplier: progress.voiceRate });
        return;
      }
    }
    gmVoiceEngine.speak(currentDialogue.spokenText, gm, {
      muted: false,
      rateMultiplier: progress.voiceRate,
    });
  };

  const cycleRate = () => {
    const rates = [0.9, 1, 1.15];
    const idx = rates.findIndex((r) => Math.abs(r - progress.voiceRate) < 0.05);
    const next = rates[(idx + 1) % rates.length];
    onUpdateVoiceSettings({ voiceRate: next });
  };

  const activeQuizChallenge =
    quizSession?.active && !quizSession.finished
      ? quizSession.challenges[quizSession.index]
      : null;

  return (
    <aside
      aria-label="Opening & Gambit Lesson Studio"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] shadow-[var(--card-shadow)]"
    >
      {/* Top GM Coach Bar + Voice Controls */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setGmPickerOpen((v) => !v)}
            className="flex items-center gap-2.5 min-w-0 text-left rounded-lg px-1.5 py-1 -ml-1.5 hover:bg-[var(--bg-container-high)] transition"
            title="Choose your Grandmaster coach"
          >
            <GmAvatar gmId={gm.id} size="md" speaking={voiceState.isSpeaking} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-[#9B2915] px-1.5 py-0.2 text-[10px] font-extrabold tracking-wide text-white">
                  {gm.title}
                </span>
                <span className="font-headline text-sm font-bold text-[var(--text-primary)] truncate">
                  {gm.name}
                </span>
                <span className="font-mono text-[11px] font-semibold text-[var(--accent-secondary)] tabular-nums">
                  {gm.peakRating}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] truncate">
                <span>{gm.specialty}</span>
                <span className="text-[var(--accent-primary)] font-semibold">· Switch GM</span>
              </div>
            </div>
          </button>

          {/* Voice Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleReplaySpeech}
              title="Hear GM voice explanation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-container)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              title={progress.voiceEnabled ? 'Mute GM Voice' : 'Unmute GM Voice'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition ${
                progress.voiceEnabled
                  ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-container)] text-[var(--text-muted)]'
              }`}
            >
              {progress.voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={cycleRate}
              title="Voice speed"
              className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-container)] px-2 font-mono text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] tabular-nums transition"
            >
              {progress.voiceRate.toFixed(progress.voiceRate === 1 ? 0 : 2).replace(/\.00$/, '')}x
            </button>
          </div>
        </div>

        {/* Collapsible GM Selector Drawer */}
        {gmPickerOpen && (
          <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {GM_COACHES.map((candidate) => {
              const selected = candidate.id === gm.id;
              return (
                <button
                  key={candidate.id}
                  type="button"
                  onClick={() => {
                    onSelectGm(candidate.id);
                    setGmPickerOpen(false);
                  }}
                  className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-container-high)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-container)] hover:border-[var(--text-muted)]'
                  }`}
                >
                  <GmAvatar gmId={candidate.id} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {candidate.name}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--accent-secondary)] tabular-nums">
                        {candidate.peakRating}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {candidate.specialty}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* 4-Level Curriculum Stepper */}
        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {curriculum.levels.map((lvl) => {
            const rec = summary.levelRecords[lvl.level];
            const isCurrent = activeLevel === lvl.level;
            const quizPassed = Boolean(rec?.quizCompleted);
            const stars = rec?.stars ?? 0;

            return (
              <button
                key={lvl.level}
                type="button"
                onClick={() => {
                  setActiveTab('lesson');
                  onSelectLevel(lvl.level);
                }}
                className={`relative flex flex-col items-start gap-0.5 rounded-lg border px-2 py-1.5 text-left transition ${
                  isCurrent
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-container)] hover:bg-[var(--bg-container-high)]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      isCurrent ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    LVL {lvl.level}
                  </span>
                  {quizPassed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  ) : rec?.lessonCompleted ? (
                    <Target className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                  ) : null}
                </div>
                <span className="w-full truncate text-[11px] font-semibold text-[var(--text-primary)]">
                  {lvl.level === 1
                    ? 'Setup'
                    : lvl.level === 2
                      ? 'Mainline'
                      : lvl.level === 3
                        ? 'Traps'
                        : 'GM Drill'}
                </span>
                <div className="flex items-center gap-0.5 pt-0.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-2.5 w-2.5 ${
                        s <= stars
                          ? 'fill-[var(--accent-secondary)] text-[var(--accent-secondary)]'
                          : 'text-[var(--border-subtle)]'
                      }`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Studio Mode Tabs */}
      {!quizSession?.active && (
        <div className="shrink-0 grid grid-cols-3 border-b border-[var(--border-subtle)] bg-[var(--bg-container-lowest)] p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('lesson')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${
              activeTab === 'lesson'
                ? 'bg-[var(--bg-container-high)] text-[var(--accent-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Lesson & Quiz</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${
              activeTab === 'ai'
                ? 'bg-[var(--bg-container-high)] text-[var(--accent-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Ask AI Coach</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('syllabus')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${
              activeTab === 'syllabus'
                ? 'bg-[var(--bg-container-high)] text-[var(--accent-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Ideas & Tree</span>
          </button>
        </div>
      )}

      {/* MAIN STUDIO BODY */}
      {quizSession?.active ? (
        /* ==================== END-OF-LEVEL QUIZ SESSION ==================== */
        <div className="flex-1 min-h-0 flex flex-col justify-between overflow-y-auto p-4 gap-4">
          {quizSession.finished ? (
            /* Quiz Completion Summary */
            <div className="flex flex-col items-center text-center gap-4 py-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent-secondary-container)] border border-[var(--accent-secondary)]/50 text-[var(--accent-secondary)] shadow-md">
                <Crown className="h-8 w-8" />
              </div>

              <div className="space-y-1">
                <h3 className="font-headline text-xl font-extrabold text-[var(--text-primary)]">
                  Level {quizSession.levelNumber} Quiz Complete!
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  {lesson.name} · {levelObj.title}
                </p>
              </div>

              <div className="flex items-center gap-2 py-1">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-8 w-8 transition-transform ${
                      s <= quizSession.earnedStars
                        ? 'fill-[var(--accent-secondary)] text-[var(--accent-secondary)] scale-105'
                        : 'text-[var(--border-subtle)]'
                    }`}
                  />
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-3">
                <div className="flex flex-col">
                  <span className="text-[11px] text-[var(--text-muted)] uppercase font-semibold">Precision</span>
                  <span className="font-headline text-lg font-bold text-[var(--accent-primary)] tabular-nums">
                    {quizSession.cleanSolves}/{quizSession.challenges.length}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-[var(--text-muted)] uppercase font-semibold">Stars</span>
                  <span className="font-headline text-lg font-bold text-[var(--accent-secondary)] tabular-nums">
                    {quizSession.earnedStars}/3
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-[var(--text-muted)] uppercase font-semibold">Reward</span>
                  <span className="font-headline text-lg font-bold text-[var(--text-primary)] tabular-nums">
                    +{quizSession.earnedXp} XP
                  </span>
                </div>
              </div>

              <div className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-3 text-left flex items-start gap-3">
                <GmAvatar gmId={gm.id} size="sm" />
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {quizSession.earnedStars === 3
                    ? `${gm.shortName}: "Flawless score! You nailed every position on the first try—ready for the next stage."`
                    : `${gm.shortName}: "Solid work! Review any tricky moments and you'll hit 3 stars effortlessly."`}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 w-full pt-1">
                {quizSession.levelNumber < 4 && (
                  <button
                    type="button"
                    onClick={() => onSelectLevel((quizSession.levelNumber + 1) as LessonLevelNumber)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-bold text-[var(--accent-on-primary)] hover:opacity-95 transition"
                  >
                    <span>Next: Level {quizSession.levelNumber + 1}</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onStartQuiz(quizSession.levelNumber)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Retry Quiz</span>
                </button>
                <button
                  type="button"
                  onClick={onExitQuiz}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] px-4 py-2.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                >
                  <span>Back to Lesson</span>
                </button>
              </div>
            </div>
          ) : activeQuizChallenge ? (
            /* Active Quiz Challenge */
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[var(--accent-secondary-container)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-on-secondary-container)]">
                      LEVEL {quizSession.levelNumber} QUIZ
                    </span>
                    <span className="font-mono text-xs font-semibold text-[var(--text-secondary)] tabular-nums">
                      Challenge {quizSession.index + 1} / {quizSession.challenges.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onExitQuiz}
                    className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
                  >
                    Exit Quiz
                  </button>
                </div>

                {/* Progress dots */}
                <div className="grid grid-cols-4 gap-1.5">
                  {quizSession.challenges.map((ch, idx) => (
                    <div
                      key={ch.id}
                      className={`h-1.5 rounded-full transition-colors ${
                        idx < quizSession.index
                          ? 'bg-[var(--accent-primary)]'
                          : idx === quizSession.index
                            ? 'bg-[var(--accent-secondary)]'
                            : 'bg-[var(--bg-container-highest)]'
                      }`}
                    />
                  ))}
                </div>

                {/* GM Speech Prompt Card */}
                <div
                  className={`rounded-xl border p-3.5 transition-colors ${
                    quizSession.status === 'correct'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12'
                      : quizSession.status === 'wrong'
                        ? 'border-rose-500/60 bg-rose-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <GmAvatar gmId={gm.id} size="sm" speaking={voiceState.isSpeaking} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-headline text-sm font-bold text-[var(--text-primary)]">
                          {activeQuizChallenge.prompt}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {quizSession.status === 'correct'
                          ? activeQuizChallenge.successExplanation
                          : quizSession.status === 'wrong'
                            ? activeQuizChallenge.wrongExplanation
                            : activeQuizChallenge.subPrompt}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Interactive Input Area */}
                {activeQuizChallenge.kind === 'play-move' ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-3.5 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-[var(--text-primary)]">
                        {quizSession.status === 'correct'
                          ? `Solved with ${activeQuizChallenge.expectedSan}!`
                          : 'Make your move directly on the chessboard'}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {quizSession.showHintArrow
                          ? activeQuizChallenge.hintText
                          : 'Drag a piece or click source and target squares.'}
                      </div>
                    </div>

                    {quizSession.status !== 'correct' && (
                      <button
                        type="button"
                        onClick={onToggleQuizHint}
                        className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          quizSession.showHintArrow
                            ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-container-high)] text-[var(--text-primary)] hover:border-[var(--accent-secondary)]'
                        }`}
                      >
                        <Lightbulb className="h-3.5 w-3.5" />
                        <span>{quizSession.showHintArrow ? 'Hint Shown' : 'Hint'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeQuizChallenge.options.map((opt, idx) => {
                      const isPicked = quizSession.selectedOptionIndex === idx;
                      const isRightOption = idx === activeQuizChallenge.correctIndex;
                      const showRight = quizSession.status === 'correct' && isRightOption;
                      const showWrong = isPicked && quizSession.status === 'wrong';

                      return (
                        <button
                          key={`${activeQuizChallenge.id}-opt-${idx}`}
                          type="button"
                          disabled={quizSession.status === 'correct'}
                          onClick={() => onAnswerChoiceQuiz(idx)}
                          className={`w-full flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs leading-relaxed transition ${
                            showRight
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)] font-semibold'
                              : showWrong
                                ? 'border-rose-500/70 bg-rose-500/12 text-rose-200'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)] hover:bg-[var(--bg-container-high)]'
                          }`}
                        >
                          <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded font-mono text-[11px] font-bold bg-[var(--bg-container-highest)] text-[var(--text-secondary)]">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span className="flex-1">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="shrink-0 flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-muted)]">
                  Clean solves so far:{' '}
                  <strong className="text-[var(--text-primary)] tabular-nums">
                    {quizSession.cleanSolves}
                  </strong>
                </span>

                {quizSession.status === 'correct' && (
                  <button
                    type="button"
                    onClick={onNextQuizQuestion}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-bold text-[var(--accent-on-primary)] hover:opacity-95 transition"
                  >
                    <span>
                      {quizSession.index + 1 >= quizSession.challenges.length
                        ? 'See Quiz Results'
                        : 'Next Challenge'}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </>
          ) : null}
        </div>
      ) : activeTab === 'lesson' ? (
        /* ==================== GUIDED GM LESSON WALKTHROUGH ==================== */
        <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
            {/* Level Header + Progress */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-headline text-sm font-extrabold text-[var(--text-primary)] truncate">
                    Level {levelObj.level}: {levelObj.title}
                  </h3>
                  {levelObj.drillMode && (
                    <span className="shrink-0 rounded bg-[var(--accent-secondary-container)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-on-secondary-container)]">
                      DRILL
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{levelObj.objective}</p>
              </div>
              <button
                type="button"
                onClick={() => onStartQuiz(activeLevel)}
                className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[var(--accent-secondary)]/60 bg-[var(--accent-secondary-container)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-on-secondary-container)] hover:opacity-90 transition"
                title="Jump directly to this level's quiz"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Quiz</span>
              </button>
            </div>

            {/* Step progress bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                <span>
                  Step {Math.min(matchedStepsCount, levelObj.steps.length)} of {levelObj.steps.length}
                </span>
                {levelRecord?.quizCompleted ? (
                  <span className="text-[var(--accent-primary)]">
                    Best Quiz: {levelRecord.bestQuizScore}/{levelRecord.quizTotal} ({levelRecord.stars}★)
                  </span>
                ) : (
                  <span>Finish steps to unlock quiz reward</span>
                )}
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--bg-container-lowest)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (Math.min(matchedStepsCount, levelObj.steps.length) / Math.max(1, levelObj.steps.length)) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* GM Narration Speech Bubble */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded bg-[var(--bg-container-high)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-primary)]">
                  <Sparkles className="h-3 w-3" />
                  {currentDialogue.badgeText}
                </span>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={progress.autoNarrate}
                    onChange={(e) => onUpdateVoiceSettings({ autoNarrate: e.target.checked })}
                    className="accent-[var(--accent-primary)] rounded"
                  />
                  <span>Auto-voice</span>
                </label>
              </div>

              <div className="font-headline text-sm font-bold text-[var(--text-primary)]">
                {currentDialogue.headline}
              </div>

              <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                {currentDialogue.spokenText}
              </p>

              {activeStep && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                  <strong className="text-[var(--accent-secondary)]">{gm.shortName}&apos;s Tip:</strong>{' '}
                  {activeStep.coachTip}
                </div>
              )}
            </div>

            {/* Next Move Callout or Level Complete Quiz CTA */}
            {isLevelWalkthroughComplete ? (
              <div className="rounded-xl border border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/12 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <Award className="h-5 w-5 text-[var(--accent-secondary)] shrink-0" />
                  <span>Level {levelObj.level} Complete! Ready for your Quiz?</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Test your recall with {levelObj.quiz.length} interactive challenges directly on the board to earn stars and XP.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartQuiz(activeLevel)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-bold text-[var(--accent-on-primary)] hover:opacity-95 transition shadow-sm"
                  >
                    <Target className="h-3.5 w-3.5" />
                    <span>Start Level {levelObj.level} Quiz ({levelObj.quiz.length} Qs)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onReplayLevel}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Replay</span>
                  </button>
                </div>
              </div>
            ) : nextStep ? (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {nextStep.color === lesson.color ? 'Your Turn to Learn' : 'Opponent Reply'}
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {levelObj.drillMode && nextStep.color === lesson.color
                      ? `Play ${nextStep.moveNumber}${nextStep.color === 'b' ? '...' : '.'} on the board from memory`
                      : `Next move: ${nextStep.moveNumber}${nextStep.color === 'b' ? '...' : '.'} ${nextStep.san}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRequestHintArrow}
                  className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-secondary)] hover:border-[var(--accent-secondary)] transition"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>Hint</span>
                </button>
              </div>
            ) : null}

            {/* Interactive Step Timeline Pills */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Level Move Sequence
              </div>
              <div className="flex flex-wrap gap-1.5">
                {levelObj.steps.map((step, idx) => {
                  const isPlayed = idx < matchedStepsCount;
                  const isCurrent = idx === matchedStepsCount - 1;
                  const hideFutureInDrill = levelObj.drillMode && !isPlayed && step.color === lesson.color;

                  return (
                    <button
                      key={`${step.ply}-${step.san}`}
                      type="button"
                      disabled={hideFutureInDrill}
                      onClick={() => onJumpToPly(step.ply)}
                      className={`rounded-md border px-2 py-1 font-mono text-xs transition ${
                        isCurrent
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-on-primary)] font-bold'
                          : isPlayed
                            ? 'border-[var(--border-subtle)] bg-[var(--bg-container-high)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-container-lowest)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                      } disabled:opacity-50`}
                    >
                      {step.color === 'w' ? `${step.moveNumber}. ` : ''}
                      {hideFutureInDrill ? '??' : step.san}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Step Controls Dock */}
          <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onStepBackward}
                disabled={matchedStepsCount === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-35 transition"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAutoPlaying((v) => !v)}
                disabled={isLevelWalkthroughComplete}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-35 ${
                  isAutoPlaying
                    ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-container)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {isAutoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isAutoPlaying ? 'Pause' : 'Auto'}</span>
              </button>
            </div>

            {!isLevelWalkthroughComplete ? (
              <button
                type="button"
                onClick={onStepForward}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-on-primary)] hover:opacity-95 transition"
              >
                <span>Play Next Step</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartQuiz(activeLevel)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-secondary)] px-3.5 py-1.5 text-xs font-bold text-[#1E1D1A] hover:opacity-95 transition"
              >
                <Target className="h-3.5 w-3.5" />
                <span>Take Level Quiz</span>
              </button>
            )}
          </div>
        </div>
      ) : activeTab === 'ai' ? (
        /* ==================== ASK AI COACH & STOCKFISH LINES ==================== */
        <div className="flex-1 min-h-0">
          <AiCoachPanel
            messages={coachMessages}
            isStreaming={isCoachStreaming}
            onSendMessage={onSendCoachMessage}
            onStopStream={onStopCoachStream}
            onPlaySuggestedMove={onPlaySuggestedMove}
            lastEvaluation={lastEvaluation}
            engineLines={engineLines}
            isEngineBusy={isEngineBusy}
            openingLabel={`${lesson.name} · ${lesson.eco}`}
            isOnBook={isOnBook}
            isGambitMode={lesson.category === 'gambit'}
            moveCountLabel={`${currentStepCount} ply`}
          />
        </div>
      ) : (
        /* ==================== SYLLABUS, KEY IDEAS, TRAPS & MOVE TREE ==================== */
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[var(--bg-container-highest)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                {lesson.eco}
              </span>
              <span className="rounded bg-[var(--bg-container-high)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                Play as {lesson.color === 'w' ? 'White' : 'Black'}
              </span>
              <span className="rounded bg-[var(--bg-container-high)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-secondary)]">
                {lesson.difficulty}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{lesson.summary}</p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
              Key Strategic Ideas
            </h4>
            <ul className="space-y-1.5">
              {lesson.keyIdeas.map((idea, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-3 py-2 text-xs leading-snug text-[var(--text-primary)]"
                >
                  {idea}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--accent-secondary)]">
              Traps & Refutations to Know
            </h4>
            <ul className="space-y-1.5">
              {lesson.trapsToKnow.map((trap, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary-container)]/35 px-3 py-2 text-xs leading-snug text-[var(--text-primary)]"
                >
                  {trap}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Interactive Variation Explorer (Click any move)
            </h4>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-2.5">
              <TreeBranchList
                nodes={lesson.tree}
                prefixSan={[]}
                depth={0}
                onSelectPath={(path) => {
                  onPlayBranchMoves(path);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

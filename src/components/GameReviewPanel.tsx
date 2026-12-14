import { Award, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import { CLASSIFICATION_META } from './ClassificationBadge';
import type { GamePhaseGrade, GameReviewResult, MoveClassification } from '../types/chess';

interface GameReviewPanelProps {
  review: GameReviewResult | null;
  isReviewing: boolean;
  playersLabel?: string;
  whiteName?: string;
  blackName?: string;
  activePly: number;
  onSelectPly: (ply: number) => void;
  onStartReview: () => void;
  hasMoves: boolean;
  aiSummaryText?: string;
  isAiStreaming?: boolean;
  onAskAiAboutMove?: (ply: number) => void;
  onOpenAiChat?: () => void;
}

const DISPLAY_KEYS: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

function PhaseGradePill({ grade, acc }: { grade?: GamePhaseGrade; acc?: number }) {
  if (!grade) return <span className="text-[11px] text-[var(--text-muted)]">—</span>;
  const meta = CLASSIFICATION_META[grade] ?? CLASSIFICATION_META.good;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
      title={typeof acc === 'number' ? `${acc}% phase accuracy` : meta.label}
    >
      <span className="font-mono font-bold">{meta.symbol}</span>
      <span>{meta.label}</span>
      {typeof acc === 'number' && <span className="font-mono text-[10px] opacity-80">{Math.round(acc)}%</span>}
    </span>
  );
}

function EvaluationGraph({
  review,
  activePly,
  onSelectPly,
}: {
  review: GameReviewResult;
  activePly: number;
  onSelectPly: (ply: number) => void;
}) {
  const moves = review.moves;
  if (moves.length === 0) return null;

  const width = 400;
  const height = 84;
  const points = [50, ...moves.map((m) => m.winPercentAfter)];
  const total = points.length - 1;

  const toX = (idx: number) => (total === 0 ? 0 : (idx / total) * width);
  const toY = (winWhite: number) => height - (Math.max(2, Math.min(98, winWhite)) / 100) * height;

  const linePath = points
    .map((w, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(w).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const activeX = toX(Math.min(activePly, total));
  const activeWin = points[Math.min(activePly, total)] ?? 50;

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        <span>Advantage Graph</span>
        <span className="font-mono text-[var(--text-secondary)]">
          Ply {activePly}/{total}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-20 rounded overflow-hidden bg-[#1D211A] border border-[var(--border-subtle)] cursor-pointer select-none"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const ply = Math.round(ratio * total);
          onSelectPly(ply);
        }}
      >
        {/* 50% equality line */}
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="rgba(255,255,255,0.18)"
          strokeDasharray="3 3"
          strokeWidth={1}
        />

        {/* White advantage fill */}
        <path d={areaPath} fill="rgba(238, 238, 210, 0.85)" />
        <path d={linePath} fill="none" stroke="#97D77E" strokeWidth={1.6} />

        {/* Key moment markers */}
        {moves.map((m) => {
          if (!['brilliant', 'great', 'mistake', 'blunder'].includes(m.classification)) {
            return null;
          }
          const meta = CLASSIFICATION_META[m.classification];
          return (
            <circle
              key={m.ply}
              cx={toX(m.ply)}
              cy={toY(m.winPercentAfter)}
              r={m.classification === 'blunder' || m.classification === 'brilliant' ? 3.5 : 2.6}
              fill={meta.badgeHex}
              stroke="#11140F"
              strokeWidth={1}
            />
          );
        })}

        {/* Active ply indicator */}
        <line
          x1={activeX}
          y1={0}
          x2={activeX}
          y2={height}
          stroke="#97D77E"
          strokeWidth={1.5}
          strokeOpacity={0.85}
        />
        <circle cx={activeX} cy={toY(activeWin)} r={3.5} fill="#FFFFFF" stroke="#2F681D" strokeWidth={1.5} />
      </svg>
    </div>
  );
}

export function GameReviewPanel({
  review,
  isReviewing,
  playersLabel,
  whiteName = 'White',
  blackName = 'Black',
  activePly,
  onSelectPly,
  onStartReview,
  hasMoves,
  aiSummaryText,
  isAiStreaming,
  onAskAiAboutMove,
  onOpenAiChat,
}: GameReviewPanelProps) {
  if (isReviewing) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-8 text-center space-y-3">
        <Loader2 className="h-8 w-8 text-[var(--accent-primary)] animate-spin mx-auto" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Running Chess.com-Style Game Review...
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Evaluating every position with Stockfish 19 to calculate accuracy, projected game rating, phases, and move classifications.
        </p>
      </div>
    );
  }

  if (!review) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-6 text-center space-y-3">
        <Award className="h-8 w-8 text-[var(--accent-secondary)] mx-auto" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Full-Game Review
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Compute Accuracy %, Projected Game Rating, Advantage Graph, Phase Grades, and every move classification.
        </p>
        <button
          disabled={!hasMoves}
          onClick={onStartReview}
          className="rounded px-4 py-2 text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 disabled:opacity-40 transition"
        >
          Analyze Current Game
        </button>
      </div>
    );
  }

  const keyMoments = review.moves.filter((m) =>
    ['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder'].includes(m.classification),
  );

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-4 space-y-3.5 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-headline text-sm font-bold text-[var(--text-primary)]">
            Game Review Report
          </h3>
          {playersLabel && (
            <p className="text-[11px] text-[var(--text-secondary)] truncate">{playersLabel}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onStartReview}
          className="shrink-0 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
        >
          Re-analyze
        </button>
      </div>

      {/* Accuracy + Projected Game Rating */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[#EEEED2] text-[#191D16] p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold opacity-80">
            <span className="truncate">{whiteName}</span>
            <span>White</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">
              {review.whiteAccuracy}%
            </span>
            {review.projectedRating && (
              <span className="rounded bg-[#191D16]/10 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                Est. {review.projectedRating.white}
              </span>
            )}
          </div>
          <div className="text-[10px] font-semibold opacity-75">Accuracy · Game Rating</div>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[#272B24] text-[#E1E4D9] p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold opacity-80">
            <span className="truncate">{blackName}</span>
            <span>Black</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">
              {review.blackAccuracy}%
            </span>
            {review.projectedRating && (
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                Est. {review.projectedRating.black}
              </span>
            )}
          </div>
          <div className="text-[10px] font-semibold opacity-75">Accuracy · Game Rating</div>
        </div>
      </div>

      {/* Advantage Graph */}
      <EvaluationGraph
        review={review}
        activePly={activePly}
        onSelectPly={onSelectPly}
      />

      {/* AI Coach Post-Game Verdict */}
      {(aiSummaryText || isAiStreaming) && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Coach Summary</span>
            </span>
            {onOpenAiChat && (
              <button
                type="button"
                onClick={onOpenAiChat}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <MessageSquare className="h-3 w-3" />
                <span>Ask Follow-up</span>
              </button>
            )}
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
            {aiSummaryText ? aiSummaryText.replace(/\*\*/g, '') : 'Generating AI game breakdown...'}
          </p>
        </div>
      )}

      {/* Game Phase Performance */}
      {review.phases && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-2.5 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Game Phases
          </div>
          <div className="space-y-1.5 text-xs">
            {(
              [
                { key: 'opening', label: 'Opening' },
                { key: 'middlegame', label: 'Middlegame' },
                { key: 'endgame', label: 'Endgame' },
              ] as const
            ).map(({ key, label }) => {
              const p = review.phases?.[key];
              if (!p?.present) return null;
              return (
                <div
                  key={key}
                  className="grid grid-cols-3 items-center gap-2 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] px-2.5 py-1.5"
                >
                  <div className="flex justify-start">
                    <PhaseGradePill grade={p.whiteGrade} acc={p.whiteAccuracy} />
                  </div>
                  <div className="text-center font-semibold text-[11px] text-[var(--text-secondary)]">
                    {label}
                  </div>
                  <div className="flex justify-end">
                    <PhaseGradePill grade={p.blackGrade} acc={p.blackAccuracy} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full 9-Row Move Classification Breakdown */}
      <div className="space-y-1 text-xs">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Move Classifications
        </div>
        {DISPLAY_KEYS.map((key) => {
          const meta = CLASSIFICATION_META[key];
          const wCount = review.summary.white[key] ?? 0;
          const bCount = review.summary.black[key] ?? 0;
          return (
            <div
              key={key}
              className="flex items-center justify-between rounded px-2.5 py-1 bg-[var(--bg-container-low)] border border-[var(--border-subtle)]"
            >
              <span
                className={`font-mono font-bold w-8 text-center ${
                  wCount > 0 ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {wCount}
              </span>
              <span className={`flex items-center gap-1.5 font-semibold ${meta.textClass}`}>
                <span className="font-mono">{meta.symbol}</span>
                <span>{meta.label}</span>
              </span>
              <span
                className={`font-mono font-bold w-8 text-center ${
                  bCount > 0 ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {bCount}
              </span>
            </div>
          );
        })}
      </div>

      {/* Clickable Key Moments */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Key Moments ({keyMoments.length})
        </div>
        {keyMoments.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Clean game with no major inaccuracies or blunders detected.
          </p>
        ) : (
          <div className="space-y-1 max-h-52 overflow-y-auto">
            {keyMoments.map((m) => {
              const meta = CLASSIFICATION_META[m.classification];
              return (
                <div
                  key={m.ply}
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs transition ${
                    activePly === m.ply
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] hover:border-[var(--accent-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPly(m.ply)}
                    className="flex-1 flex items-center justify-between gap-2 text-left min-w-0"
                  >
                    <span className="font-mono text-[var(--text-primary)] shrink-0">
                      {m.moveNumber}.{m.color === 'b' ? '..' : ''} {m.moveSan}
                    </span>
                    <span className={`font-semibold truncate ${meta.textClass}`}>
                      {meta.symbol} {meta.label} · Best: {m.bestMoveSan}
                    </span>
                  </button>
                  {onAskAiAboutMove && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPly(m.ply);
                        onAskAiAboutMove(m.ply);
                      }}
                      className="shrink-0 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                    >
                      Ask AI
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

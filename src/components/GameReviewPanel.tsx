import { Award, Loader2 } from 'lucide-react';
import { CLASSIFICATION_META } from './ClassificationBadge';
import type { GameReviewResult, MoveClassification } from '../types/chess';

interface GameReviewPanelProps {
  review: GameReviewResult | null;
  isReviewing: boolean;
  playersLabel?: string;
  activePly: number;
  onSelectPly: (ply: number) => void;
  onStartReview: () => void;
  hasMoves: boolean;
}

const DISPLAY_KEYS: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'inaccuracy',
  'mistake',
  'blunder',
];

export function GameReviewPanel({
  review,
  isReviewing,
  playersLabel,
  activePly,
  onSelectPly,
  onStartReview,
  hasMoves,
}: GameReviewPanelProps) {
  if (isReviewing) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-6 text-center space-y-3">
        <Loader2 className="h-7 w-7 text-[var(--accent-primary)] animate-spin mx-auto" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Running Full Stockfish 19 Game Review...
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Analyzing every position to compute accuracy, blunders, and best-move suggestions.
        </p>
      </div>
    );
  }

  if (!review) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-5 text-center space-y-3">
        <Award className="h-7 w-7 text-[var(--accent-secondary)] mx-auto" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Full-Game Stockfish Review
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Compute White &amp; Black Accuracy % and classify every move like Chess.com.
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

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-headline text-sm font-bold text-[var(--text-primary)]">
            Game Review Summary
          </h3>
          {playersLabel && <p className="text-[11px] text-[var(--text-secondary)]">{playersLabel}</p>}
        </div>
        <button
          onClick={onStartReview}
          className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
        >
          Re-analyze
        </button>
      </div>

      {/* Accuracy Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] p-2.5 text-center">
          <div className="text-[11px] text-[var(--text-secondary)]">White Accuracy</div>
          <div className="font-mono text-xl font-bold text-[var(--accent-primary)] tabular-nums">
            {review.whiteAccuracy}%
          </div>
        </div>
        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] p-2.5 text-center">
          <div className="text-[11px] text-[var(--text-secondary)]">Black Accuracy</div>
          <div className="font-mono text-xl font-bold text-[var(--accent-secondary)] tabular-nums">
            {review.blackAccuracy}%
          </div>
        </div>
      </div>

      {/* Classification breakdown */}
      <div className="space-y-1 text-xs">
        {DISPLAY_KEYS.map((key) => {
          const meta = CLASSIFICATION_META[key];
          const wCount = review.summary.white[key] ?? 0;
          const bCount = review.summary.black[key] ?? 0;
          if (wCount === 0 && bCount === 0) return null;
          return (
            <div
              key={key}
              className="flex items-center justify-between rounded px-2 py-1 bg-[var(--bg-container-low)] border border-[var(--border-subtle)]"
            >
              <span className="font-mono font-bold w-8 text-center text-[var(--text-primary)]">
                {wCount}
              </span>
              <span className={`flex items-center gap-1.5 font-semibold ${meta.textClass}`}>
                <span className="font-mono">{meta.symbol}</span>
                <span>{meta.label}</span>
              </span>
              <span className="font-mono font-bold w-8 text-center text-[var(--text-primary)]">
                {bCount}
              </span>
            </div>
          );
        })}
      </div>

      {/* Clickable Key Moments */}
      <div className="space-y-1 max-h-44 overflow-y-auto pt-1">
        {review.moves
          .filter((m) => ['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder'].includes(m.classification))
          .map((m) => {
            const meta = CLASSIFICATION_META[m.classification];
            return (
              <button
                key={m.ply}
                onClick={() => onSelectPly(m.ply)}
                className={`w-full flex items-center justify-between rounded border px-2.5 py-1.5 text-left text-xs transition ${
                  activePly === m.ply
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] hover:border-[var(--accent-primary)]'
                }`}
              >
                <span className="font-mono text-[var(--text-primary)]">
                  {m.moveNumber}.{m.color === 'b' ? '..' : ''} {m.moveSan}
                </span>
                <span className={`font-semibold ${meta.textClass}`}>
                  {meta.symbol} {meta.label} (Best: {m.bestMoveSan})
                </span>
              </button>
            );
          })}
      </div>
    </div>
  );
}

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
      <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-6 text-center space-y-3">
        <Loader2 className="h-7 w-7 text-emerald-400 animate-spin mx-auto" />
        <p className="text-sm font-semibold text-stone-100">Running Full Stockfish 19 Game Review...</p>
        <p className="text-xs text-stone-400">
          Analyzing every position to compute accuracy, blunders, and best-move suggestions.
        </p>
      </div>
    );
  }

  if (!review) {
    return (
      <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-5 text-center space-y-3">
        <Award className="h-7 w-7 text-amber-400 mx-auto" />
        <p className="text-sm font-semibold text-stone-100">Full-Game Stockfish Review</p>
        <p className="text-xs text-stone-400">
          Compute White & Black Accuracy % and classify every move like Chess.com.
        </p>
        <button
          disabled={!hasMoves}
          onClick={onStartReview}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 transition"
        >
          Analyze Current Game
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-stone-100">Game Review Summary</h3>
          {playersLabel && <p className="text-[11px] text-stone-400">{playersLabel}</p>}
        </div>
        <button
          onClick={onStartReview}
          className="text-[11px] text-emerald-400 hover:text-emerald-300"
        >
          Re-analyze
        </button>
      </div>

      {/* Accuracy Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-lg border border-stone-700 bg-stone-200/10 p-2.5 text-center">
          <div className="text-[11px] text-stone-400">White Accuracy</div>
          <div className="font-mono text-xl font-bold text-stone-100">{review.whiteAccuracy}%</div>
        </div>
        <div className="rounded-lg border border-stone-700 bg-stone-900/70 p-2.5 text-center">
          <div className="text-[11px] text-stone-400">Black Accuracy</div>
          <div className="font-mono text-xl font-bold text-stone-100">{review.blackAccuracy}%</div>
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
              className="flex items-center justify-between rounded px-2 py-1 bg-stone-900/50"
            >
              <span className="font-mono font-bold w-8 text-center text-stone-200">{wCount}</span>
              <span className={`flex items-center gap-1.5 font-medium ${meta.textClass}`}>
                <span className="font-mono">{meta.symbol}</span>
                <span>{meta.label}</span>
              </span>
              <span className="font-mono font-bold w-8 text-center text-stone-200">{bCount}</span>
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
                className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                  activePly === m.ply
                    ? 'border-emerald-500 bg-emerald-500/15'
                    : 'border-stone-800 bg-stone-900/60 hover:border-stone-700'
                }`}
              >
                <span className="font-mono text-stone-200">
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

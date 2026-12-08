import { Play } from 'lucide-react';
import { OPENING_LESSONS, getMainlineSequence } from '../data/openings';
import type { OpeningLesson } from '../types/chess';

export interface RepertoireStats {
  masteredIds: string[];
  sessionsCount: number;
  movesReviewed: number;
  lineAccuracy: Record<string, number>;
}

interface MyRepertoireProps {
  stats: RepertoireStats;
  onPracticeLesson: (lesson: OpeningLesson, mode: 'learn' | 'practice') => void;
}

function formatLinePreview(lesson: OpeningLesson): string {
  const seq = getMainlineSequence(lesson).slice(0, 6);
  const parts: string[] = [];
  for (let i = 0; i < seq.length; i++) {
    if (i % 2 === 0) parts.push(`${Math.floor(i / 2) + 1}. ${seq[i].san}`);
    else parts.push(seq[i].san);
  }
  return parts.join(' ');
}

export function MyRepertoire({ stats, onPracticeLesson }: MyRepertoireProps) {
  const whiteLessons = OPENING_LESSONS.filter((l) => l.color === 'w');
  const blackLessons = OPENING_LESSONS.filter((l) => l.color === 'b');

  const avgFor = (list: OpeningLesson[], fallback: number) => {
    const scored = list
      .map((l) => stats.lineAccuracy[l.id] ?? (stats.masteredIds.includes(l.id) ? 95 : null))
      .filter((v): v is number => v !== null);
    if (scored.length === 0) return fallback;
    return Math.round(scored.reduce((a, b) => a + b, 0) / scored.length);
  };

  const whiteAcc = avgFor(whiteLessons, 0);
  const blackAcc = avgFor(blackLessons, 0);

  const weakestLesson =
    OPENING_LESSONS.slice().sort((a, b) => {
      const sa = stats.lineAccuracy[a.id] ?? (stats.masteredIds.includes(a.id) ? 95 : 0);
      const sb = stats.lineAccuracy[b.id] ?? (stats.masteredIds.includes(b.id) ? 95 : 0);
      return sa - sb;
    })[0] ?? OPENING_LESSONS[0];

  const featuredSaved = OPENING_LESSONS.filter(
    (l) =>
      stats.masteredIds.includes(l.id) ||
      stats.lineAccuracy[l.id] !== undefined ||
      ['italian-game', 'evans-gambit', 'stafford-gambit', 'queens-gambit', 'sicilian-defense'].includes(l.id),
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[34px] font-bold tracking-tight text-[var(--text-primary)]">
            My Chess Repertoire
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Track accuracy across your White and Black lines and jump back into step-by-step opening drills.
          </p>
        </div>

        <button
          onClick={() => onPracticeLesson(weakestLesson, 'practice')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 font-semibold text-sm transition"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Drill Weakest Line</span>
        </button>
      </header>

      {/* Top Metrics */}
      <section aria-label="Repertoire metrics" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="p-4 rounded-md bg-[var(--bg-container)] border border-[var(--border-subtle)] flex flex-col gap-1">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
            White Accuracy
          </span>
          <span className="font-headline text-[40px] leading-[48px] font-bold text-[var(--accent-primary)] tabular-nums">
            {whiteAcc > 0 ? `${whiteAcc}%` : '—'}
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {stats.masteredIds.filter((id) => whiteLessons.some((w) => w.id === id)).length} of {whiteLessons.length} White lines mastered
          </span>
        </article>

        <article className="p-4 rounded-md bg-[var(--bg-container)] border border-[var(--border-subtle)] flex flex-col gap-1">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
            Black Accuracy
          </span>
          <span className="font-headline text-[40px] leading-[48px] font-bold text-[var(--accent-secondary)] tabular-nums">
            {blackAcc > 0 ? `${blackAcc}%` : '—'}
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {stats.masteredIds.filter((id) => blackLessons.some((b) => b.id === id)).length} of {blackLessons.length} Black lines mastered
          </span>
        </article>

        <article className="p-4 rounded-md bg-[var(--bg-container)] border border-[var(--border-subtle)] flex flex-col gap-1">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
            AI Coach Sessions
          </span>
          <span className="font-headline text-[40px] leading-[48px] font-bold text-[var(--text-primary)] tabular-nums">
            {stats.sessionsCount}
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {stats.movesReviewed} Stockfish-evaluated moves reviewed
          </span>
        </article>
      </section>

      {/* Saved Lines List */}
      <section aria-label="Saved openings and gambits" className="flex flex-col gap-3">
        <h2 className="font-headline text-[22px] font-bold text-[var(--text-primary)]">
          Saved Lines
        </h2>
        <div className="rounded-lg bg-[var(--bg-container)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
          {featuredSaved.map((lesson) => {
            const isGambit = lesson.category === 'gambit';
            const isMastered = stats.masteredIds.includes(lesson.id);
            const acc = stats.lineAccuracy[lesson.id] ?? (isMastered ? 100 : 0);

            return (
              <div
                key={lesson.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {lesson.name}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold ${
                        isGambit
                          ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                          : 'bg-[var(--bg-container-high)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {isGambit ? `Gambit · ${lesson.color === 'w' ? 'White' : 'Black'}` : lesson.color === 'w' ? 'White' : 'Black'}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs ${
                      isGambit ? 'text-[var(--accent-secondary)]' : 'text-[var(--accent-primary)]'
                    }`}
                  >
                    {formatLinePreview(lesson)}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      isMastered
                        ? isGambit
                          ? 'text-[var(--accent-secondary)]'
                          : 'text-[var(--accent-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {isMastered ? `${acc}% Mastered` : acc > 0 ? `${acc}% Practiced` : 'Not drilled yet'}
                  </span>
                  <button
                    onClick={() => onPracticeLesson(lesson, 'practice')}
                    className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] text-sm font-semibold hover:opacity-90 transition"
                  >
                    Practice
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

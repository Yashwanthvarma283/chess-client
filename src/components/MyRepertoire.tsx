import { Award, Play, Star } from 'lucide-react';
import { getGmCoachById } from '../data/gmCoaches';
import { getOpeningCompletionSummary } from '../data/openingCurriculum';
import { OPENING_LESSONS, getMainlineSequence } from '../data/openings';
import { GmAvatar } from './GmAvatar';
import { MiniChessPreview } from './MiniChessPreview';
import type { CurriculumProgressState, LessonLevelNumber, OpeningLesson } from '../types/chess';

export interface RepertoireStats {
  masteredIds: string[];
  sessionsCount: number;
  movesReviewed: number;
  lineAccuracy: Record<string, number>;
}

interface MyRepertoireProps {
  stats: RepertoireStats;
  curriculumProgress: CurriculumProgressState;
  onPracticeLesson: (lesson: OpeningLesson, level?: LessonLevelNumber) => void;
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

export function MyRepertoire({ stats, curriculumProgress, onPracticeLesson }: MyRepertoireProps) {
  const whiteLessons = OPENING_LESSONS.filter((l) => l.color === 'w');
  const blackLessons = OPENING_LESSONS.filter((l) => l.color === 'b');
  const gm = getGmCoachById(curriculumProgress.selectedGmId);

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

  const featuredSaved = OPENING_LESSONS.filter((l) => {
    const sum = getOpeningCompletionSummary(curriculumProgress, l.id);
    return (
      sum.levelsDone > 0 ||
      stats.masteredIds.includes(l.id) ||
      stats.lineAccuracy[l.id] !== undefined ||
      ['italian-game', 'evans-gambit', 'stafford-gambit', 'queens-gambit', 'sicilian-defense', 'london-system'].includes(l.id)
    );
  });

  const totalStarsEarned = OPENING_LESSONS.reduce(
    (acc, l) => acc + getOpeningCompletionSummary(curriculumProgress, l.id).totalStars,
    0,
  );

  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-6 pb-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] p-5 shadow-[var(--card-shadow)]">
        <div className="flex items-center gap-3.5 min-w-0">
          <GmAvatar gmId={gm.id} size="lg" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
              My Chess Repertoire
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Training with <strong className="text-[var(--text-primary)]">GM {gm.name}</strong> ·{' '}
              <span className="text-[var(--accent-secondary)] font-semibold">{curriculumProgress.xp} XP</span> ·{' '}
              <span className="text-[var(--accent-primary)] font-semibold">{totalStarsEarned} Quiz Stars</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onPracticeLesson(weakestLesson, 1)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-95 font-bold text-sm transition"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Drill Weakest Line</span>
        </button>
      </header>

      {/* Top Metrics */}
      <section aria-label="Repertoire metrics" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="p-4 rounded-xl bg-[var(--bg-container)] border border-[var(--border-subtle)] flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            White Accuracy
          </span>
          <span className="font-headline text-4xl font-extrabold text-[var(--accent-primary)] tabular-nums">
            {whiteAcc > 0 ? `${whiteAcc}%` : '—'}
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {stats.masteredIds.filter((id) => whiteLessons.some((w) => w.id === id)).length} of {whiteLessons.length} White lines studied
          </span>
        </article>

        <article className="p-4 rounded-xl bg-[var(--bg-container)] border border-[var(--border-subtle)] flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            Black Accuracy
          </span>
          <span className="font-headline text-4xl font-extrabold text-[var(--accent-secondary)] tabular-nums">
            {blackAcc > 0 ? `${blackAcc}%` : '—'}
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {stats.masteredIds.filter((id) => blackLessons.some((b) => b.id === id)).length} of {blackLessons.length} Black lines studied
          </span>
        </article>

        <article className="p-4 rounded-xl bg-[var(--bg-container)] border border-[var(--border-subtle)] flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            Study Activity
          </span>
          <span className="font-headline text-4xl font-extrabold text-[var(--text-primary)] tabular-nums">
            {stats.sessionsCount}
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {stats.movesReviewed} moves analyzed · {totalStarsEarned} stars earned
          </span>
        </article>
      </section>

      {/* Saved Lines List */}
      <section aria-label="Saved openings and gambits" className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-extrabold text-[var(--text-primary)]">
          Active Courses & Repertoire
        </h2>
        <div className="rounded-xl bg-[var(--bg-container)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
          {featuredSaved.map((lesson) => {
            const isGambit = lesson.category === 'gambit';
            const sum = getOpeningCompletionSummary(curriculumProgress, lesson.id);
            const acc = stats.lineAccuracy[lesson.id] ?? (sum.quizzesDone === 4 ? 100 : 0);
            const nextLevel = ([1, 2, 3, 4] as LessonLevelNumber[]).find(
              (l) => !sum.levelRecords[l]?.quizCompleted,
            ) ?? 1;

            return (
              <div
                key={lesson.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[var(--bg-container-low)] transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 shrink-0 rounded overflow-hidden">
                    <MiniChessPreview
                      movesSan={getMainlineSequence(lesson).map((s) => s.san)}
                      orientation={lesson.color === 'w' ? 'white' : 'black'}
                      isGambit={isGambit}
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-headline text-base font-bold text-[var(--text-primary)]">
                        {lesson.name}
                      </h3>
                      <span className="font-mono text-[11px] font-bold text-[var(--text-muted)]">
                        {lesson.eco}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isGambit
                            ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                            : 'bg-[var(--bg-container-high)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {isGambit ? `Gambit · ${lesson.color === 'w' ? 'White' : 'Black'}` : lesson.color === 'w' ? 'White' : 'Black'}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-xs truncate ${
                        isGambit ? 'text-[var(--accent-secondary)]' : 'text-[var(--accent-primary)]'
                      }`}
                    >
                      {formatLinePreview(lesson)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[var(--text-secondary)] tabular-nums">
                      {sum.quizzesDone}/4 Levels
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[var(--accent-secondary)] tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {sum.totalStars}/12
                    </span>
                    {acc > 0 && (
                      <span className="hidden sm:inline-flex items-center gap-1 rounded bg-[var(--bg-container-high)] px-2 py-0.5 font-mono text-[11px] text-[var(--accent-primary)]">
                        <Award className="h-3 w-3" />
                        {acc}%
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onPracticeLesson(lesson, nextLevel)}
                    className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] text-xs font-bold hover:opacity-95 transition"
                  >
                    {sum.quizzesDone === 4 ? 'Review' : `Level ${nextLevel}`}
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

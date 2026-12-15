import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Flame,
  GraduationCap,
  Search,
  Star,
  Volume2,
} from 'lucide-react';
import { GM_COACHES, getGmCoachById } from '../data/gmCoaches';
import { getOpeningCompletionSummary } from '../data/openingCurriculum';
import { OPENING_LESSONS, getMainlineSequence } from '../data/openings';
import { GmAvatar } from './GmAvatar';
import { MiniChessPreview } from './MiniChessPreview';
import type {
  CurriculumProgressState,
  GmCoachId,
  LessonLevelNumber,
  OpeningLesson,
} from '../types/chess';

interface CatalogListPageProps {
  kind: 'openings' | 'gambits';
  progress: CurriculumProgressState;
  onSelectGm: (gmId: GmCoachId) => void;
  onSelect: (lesson: OpeningLesson, startLevel?: LessonLevelNumber) => void;
}

function formatLine(lesson: OpeningLesson): string {
  const seq = getMainlineSequence(lesson).slice(0, 6);
  const out: string[] = [];
  for (let i = 0; i < seq.length; i++) {
    if (i % 2 === 0) out.push(`${Math.floor(i / 2) + 1}. ${seq[i].san}`);
    else out.push(seq[i].san);
  }
  return out.join(' ');
}

export function CatalogListPage({
  kind,
  progress,
  onSelectGm,
  onSelect,
}: CatalogListPageProps) {
  const [query, setQuery] = useState('');
  const [colorFilter, setColorFilter] = useState<'all' | 'w' | 'b'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'Beginner' | 'Intermediate' | 'Advanced'>('all');

  const isGambitCatalog = kind === 'gambits';
  const selectedGm = getGmCoachById(progress.selectedGmId);

  const catalogBase = useMemo(
    () =>
      OPENING_LESSONS.filter((l) =>
        isGambitCatalog ? l.category === 'gambit' : l.category !== 'gambit',
      ),
    [isGambitCatalog],
  );

  const catalogSummary = useMemo(() => {
    let completedLevels = 0;
    let totalStars = 0;
    const totalLevels = catalogBase.length * 4;
    const maxStars = catalogBase.length * 12;

    for (const lesson of catalogBase) {
      const sum = getOpeningCompletionSummary(progress, lesson.id);
      completedLevels += sum.levelsDone;
      totalStars += sum.totalStars;
    }
    return { completedLevels, totalLevels, totalStars, maxStars };
  }, [catalogBase, progress]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogBase.filter((l) => {
      if (colorFilter !== 'all' && l.color !== colorFilter) return false;
      if (difficultyFilter !== 'all' && l.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.eco.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q)
      );
    });
  }, [catalogBase, colorFilter, difficultyFilter, query]);

  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-5 pb-8">
      {/* Hero Course Banner */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] p-5 shadow-[var(--card-shadow)] flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                  isGambitCatalog
                    ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-secondary)]'
                    : 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                }`}
              >
                {isGambitCatalog ? <Flame className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
              </span>
              <h1 className="font-headline text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                {isGambitCatalog ? 'Gambits Lab & Trap Academy' : 'Openings Academy'}
              </h1>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {isGambitCatalog
                ? 'Master sharp pawn sacrifices, lethal opening traps, and refutations in 4 guided levels with your chosen Grandmaster coach and end-of-level quizzes.'
                : 'Learn every essential chess opening move-by-move with Grandmaster voice narration, 4 structured difficulty levels, and interactive board quizzes.'}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-4 py-2.5 shrink-0">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Levels Cleared
              </span>
              <span className="font-headline text-lg font-extrabold text-[var(--accent-primary)] tabular-nums">
                {catalogSummary.completedLevels}/{catalogSummary.totalLevels}
              </span>
            </div>
            <div className="h-7 w-px bg-[var(--border-subtle)]" />
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Quiz Stars
              </span>
              <span className="font-headline text-lg font-extrabold text-[var(--accent-secondary)] tabular-nums inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-current" />
                {catalogSummary.totalStars}
              </span>
            </div>
            <div className="h-7 w-px bg-[var(--border-subtle)]" />
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Coach XP
              </span>
              <span className="font-headline text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
                {progress.xp}
              </span>
            </div>
          </div>
        </div>

        {/* Grandmaster Coach Selection Strip */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
              <Volume2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>Select Your Grandmaster Coach & Voice</span>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Active: <strong className="text-[var(--text-primary)]">{selectedGm.name}</strong> — {selectedGm.specialty}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {GM_COACHES.map((gm) => {
              const active = gm.id === selectedGm.id;
              return (
                <button
                  key={gm.id}
                  type="button"
                  onClick={() => onSelectGm(gm.id)}
                  className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] hover:bg-[var(--bg-container-high)]'
                  }`}
                >
                  <GmAvatar gmId={gm.id} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {gm.shortName}
                      </span>
                      {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate">
                      GM · {gm.peakRating}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] flex items-center">
          <Search className="h-4 w-4 absolute left-3.5 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isGambitCatalog
                ? 'Search gambits, ECO code, or traps...'
                : 'Search openings, ECO code, or defenses...'
            }
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-[var(--bg-container)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-0.5">
            {(
              [
                { id: 'all', label: 'All Sides' },
                { id: 'w', label: 'White' },
                { id: 'b', label: 'Black' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setColorFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                  colorFilter === opt.id
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-0.5">
            {(['all', 'Beginner', 'Intermediate', 'Advanced'] as const).map((diff) => (
              <button
                key={diff}
                type="button"
                onClick={() => setDifficultyFilter(diff)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                  difficultyFilter === diff
                    ? 'bg-[var(--bg-container-highest)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {diff === 'all' ? 'All Levels' : diff}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Course Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((lesson) => {
          const seq = getMainlineSequence(lesson).map((s) => s.san);
          const sum = getOpeningCompletionSummary(progress, lesson.id);
          const isMastered = sum.quizzesDone === 4;
          const nextUnfinishedLevel = ([1, 2, 3, 4] as LessonLevelNumber[]).find(
            (lvl) => !sum.levelRecords[lvl]?.quizCompleted,
          );
          const targetLevel: LessonLevelNumber = nextUnfinishedLevel ?? 1;

          return (
            <article
              key={lesson.id}
              className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] hover:border-[var(--accent-primary)]/70 transition shadow-[var(--card-shadow)] flex flex-col justify-between overflow-hidden"
            >
              <div className="p-4 flex gap-3.5">
                {/* Mini Chessboard Thumbnail */}
                <button
                  type="button"
                  onClick={() => onSelect(lesson, targetLevel)}
                  className="w-24 h-24 shrink-0 rounded-lg overflow-hidden transition-transform group-hover:scale-[1.02]"
                  title={`Open ${lesson.name}`}
                >
                  <MiniChessPreview
                    movesSan={seq}
                    orientation={lesson.color === 'w' ? 'white' : 'black'}
                    isGambit={lesson.category === 'gambit'}
                  />
                </button>

                <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                        {lesson.eco}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            lesson.color === 'w'
                              ? 'bg-[#EAE6DC] text-[#1E1D1A]'
                              : 'bg-[#1E1D1A] text-[#EAE6DC] border border-[var(--border-subtle)]'
                          }`}
                        >
                          {lesson.color === 'w' ? 'White' : 'Black'}
                        </span>
                        <span className="rounded bg-[var(--bg-container-high)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          {lesson.difficulty}
                        </span>
                      </div>
                    </div>

                    <h2 className="font-headline text-base font-extrabold text-[var(--text-primary)] truncate mt-0.5">
                      {lesson.name}
                    </h2>
                    <div className="font-mono text-[11px] text-[var(--accent-secondary)] truncate">
                      {formatLine(lesson)}
                    </div>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-snug">
                    {lesson.summary}
                  </p>
                </div>
              </div>

              {/* Bottom 4-Level Progress & Launch CTA */}
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-1">
                    {([1, 2, 3, 4] as LessonLevelNumber[]).map((lvl) => {
                      const rec = sum.levelRecords[lvl];
                      const done = Boolean(rec?.quizCompleted);
                      const started = Boolean(rec?.lessonCompleted);
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => onSelect(lesson, lvl)}
                          title={`Level ${lvl}${done ? ` (${rec?.stars}★)` : ''}`}
                          className={`h-5 px-1.5 rounded text-[10px] font-mono font-bold border transition ${
                            done
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                              : started
                                ? 'border-[var(--accent-secondary)]/60 bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-container)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          L{lvl}
                        </button>
                      );
                    })}
                    <span className="ml-1 inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-[var(--accent-secondary)] tabular-nums">
                      <Star className="h-3 w-3 fill-current" />
                      {sum.totalStars}/12
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelect(lesson, targetLevel)}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    isMastered
                      ? 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/50'
                      : isGambitCatalog
                        ? 'bg-[var(--accent-secondary)] text-[#1E1D1A] hover:opacity-95'
                        : 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-95'
                  }`}
                >
                  {isMastered ? (
                    <>
                      <Award className="h-3.5 w-3.5" />
                      <span>Mastered</span>
                    </>
                  ) : (
                    <>
                      <span>{sum.quizzesDone > 0 ? `Level ${targetLevel}` : 'Learn'}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}

        {items.length === 0 && (
          <div className="col-span-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] px-4 py-12 text-center text-sm text-[var(--text-secondary)]">
            No matching {isGambitCatalog ? 'gambits' : 'openings'} found for your filters.
          </div>
        )}
      </div>
    </div>
  );
}

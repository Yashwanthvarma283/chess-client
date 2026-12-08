import { useMemo, useState } from 'react';
import { BookOpen, Flame, Search, CheckCircle2, Play, GraduationCap } from 'lucide-react';
import { OPENING_LESSONS } from '../data/openings';
import type { OpeningLesson } from '../types/chess';

interface OpeningsAcademyProps {
  selectedLessonId: string | null;
  masteredIds: string[];
  onStartLesson: (lesson: OpeningLesson, mode: 'learn' | 'practice') => void;
}

export function OpeningsAcademy({
  selectedLessonId,
  masteredIds,
  onStartLesson,
}: OpeningsAcademyProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | OpeningLesson['category']>('all');
  const [colorFilter, setColorFilter] = useState<'all' | 'w' | 'b'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OPENING_LESSONS.filter((lesson) => {
      if (categoryFilter !== 'all' && lesson.category !== categoryFilter) return false;
      if (colorFilter !== 'all' && lesson.color !== colorFilter) return false;
      if (!q) return true;
      return (
        lesson.name.toLowerCase().includes(q) ||
        lesson.eco.toLowerCase().includes(q) ||
        lesson.summary.toLowerCase().includes(q)
      );
    });
  }, [query, categoryFilter, colorFilter]);

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-lg font-bold text-stone-100 flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-400" />
              Openings & Gambits Academy
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Learn theory step-by-step with AI explanations, drill lines in Practice mode, or test custom deviations with Stockfish.
            </p>
          </div>
          <div className="text-xs font-medium text-stone-300 rounded-lg border border-stone-700 bg-stone-800/70 px-3 py-1.5">
            Mastered: <span className="text-emerald-400 font-bold">{masteredIds.length}</span> / {OPENING_LESSONS.length}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Stafford, Queen's Gambit, Sicilian, C51..."
              className="w-full rounded-lg border border-stone-700 bg-[#161512] pl-9 pr-3 py-2 text-xs text-stone-100 placeholder:text-stone-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'gambit', label: 'Gambits' },
                { id: 'e4', label: '1.e4' },
                { id: 'd4', label: '1.d4' },
                { id: 'defense', label: 'Defenses' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCategoryFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  categoryFilter === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-800/80 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1">
            {(
              [
                { id: 'all', label: 'Both Sides' },
                { id: 'w', label: 'White' },
                { id: 'b', label: 'Black' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                onClick={() => setColorFilter(c.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  colorFilter === c.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-stone-800/80 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Lesson Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.map((lesson) => {
          const isMastered = masteredIds.includes(lesson.id);
          const isSelected = selectedLessonId === lesson.id;
          return (
            <div
              key={lesson.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                isSelected
                  ? 'border-emerald-500/70 bg-[#23211c]'
                  : 'border-stone-800 bg-[#1e1c18] hover:border-stone-700'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-stone-300">
                      {lesson.eco}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        lesson.category === 'gambit'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                      }`}
                    >
                      {lesson.category}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        lesson.color === 'w'
                          ? 'bg-stone-200 text-stone-900'
                          : 'bg-stone-900 text-stone-200 border border-stone-700'
                      }`}
                    >
                      {lesson.color === 'w' ? 'White' : 'Black'}
                    </span>
                  </div>
                  {isMastered && (
                    <span title="Mastered in Practice mode">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    </span>
                  )}
                </div>

                <h3 className="mt-2.5 text-base font-bold text-stone-100">{lesson.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-400 line-clamp-2">
                  {lesson.summary}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-stone-400">
                  <span className="rounded bg-stone-900/80 px-2 py-0.5 border border-stone-800">
                    {lesson.difficulty}
                  </span>
                  <span className="rounded bg-stone-900/80 px-2 py-0.5 border border-stone-800">
                    {lesson.trapsToKnow.length} trap{lesson.trapsToKnow.length === 1 ? '' : 's'}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => onStartLesson(lesson, 'learn')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800/90 px-3 py-2 text-xs font-semibold text-stone-100 hover:bg-stone-700 transition"
                >
                  <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                  Learn
                </button>
                <button
                  onClick={() => onStartLesson(lesson, 'practice')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  Practice
                </button>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full rounded-xl border border-stone-800 bg-[#1e1c18] p-8 text-center text-stone-400 text-sm">
            No openings or gambits match "{query}".
          </div>
        )}
      </div>

      {/* Quick Sandbox callout */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-800 bg-[#1b1916] px-4 py-3 text-xs text-stone-400">
        <div className="flex items-center gap-2">
          <Play className="h-4 w-4 text-emerald-400" />
          <span>
            Tip: Even inside <strong className="text-stone-200">Learn</strong> or{' '}
            <strong className="text-stone-200">Practice</strong>, you can play{' '}
            <strong className="text-emerald-300">any custom move</strong> on the board and Stockfish + AI Coach will evaluate it right away!
          </span>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { ArrowRight, Bot, CheckCircle2, Search, Zap } from 'lucide-react';
import { OPENING_LESSONS, getMainlineSequence } from '../data/openings';
import type { OpeningLesson } from '../types/chess';

interface OpeningsAcademyProps {
  selectedLessonId: string | null;
  masteredIds: string[];
  onStartLesson: (lesson: OpeningLesson, mode: 'learn' | 'practice') => void;
  onResumeCoach: () => void;
}

function formatPreviewMoves(lesson: OpeningLesson): string {
  const seq = getMainlineSequence(lesson).slice(0, 6);
  const out: string[] = [];
  for (let i = 0; i < seq.length; i++) {
    if (i % 2 === 0) out.push(`${Math.floor(i / 2) + 1}. ${seq[i].san}`);
    else out.push(seq[i].san);
  }
  return out.join(' ');
}

export function OpeningsAcademy({
  selectedLessonId,
  masteredIds,
  onStartLesson,
  onResumeCoach,
}: OpeningsAcademyProps) {
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<'all' | 'opening' | 'gambit'>('all');
  const [colorFilter, setColorFilter] = useState<'all' | 'w' | 'b'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OPENING_LESSONS.filter((lesson) => {
      if (moduleFilter === 'gambit' && lesson.category !== 'gambit') return false;
      if (moduleFilter === 'opening' && lesson.category === 'gambit') return false;
      if (colorFilter !== 'all' && lesson.color !== colorFilter) return false;
      if (!q) return true;
      return (
        lesson.name.toLowerCase().includes(q) ||
        lesson.eco.toLowerCase().includes(q) ||
        lesson.summary.toLowerCase().includes(q)
      );
    });
  }, [query, moduleFilter, colorFilter]);

  const defaultOpening = OPENING_LESSONS.find((l) => l.id === 'italian-game') ?? OPENING_LESSONS[0];
  const defaultGambit = OPENING_LESSONS.find((l) => l.id === 'evans-gambit') ?? OPENING_LESSONS[0];

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header & Search (Stitch Openings Hub) */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[34px] font-bold tracking-tight text-[var(--text-primary)]">
            Openings &amp; Gambits Training Hub
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Pick a classical opening or sharp gambit to practice move-by-move with your AI Coach and Stockfish sparring partner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex items-center w-72">
            <Search className="h-4 w-4 absolute left-3 text-[var(--text-secondary)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Sicilian, Evans, C51..."
              className="w-full pl-9 pr-3 py-2 rounded bg-[var(--bg-container-highest)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
            />
          </div>
          <button
            onClick={onResumeCoach}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 font-semibold text-sm transition"
          >
            <Bot className="h-4 w-4" />
            <span>Resume AI Coach</span>
          </button>
        </div>
      </header>

      {/* Filter Strip: Module & Side Selection */}
      <section aria-label="Training filters" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `All Modules (${OPENING_LESSONS.length})` },
              { id: 'opening', label: 'Openings' },
              { id: 'gambit', label: 'Gambits' },
            ] as const
          ).map((tab) => {
            const active = moduleFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setModuleFilter(tab.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                    : 'bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">Play Side:</span>
          {(
            [
              { id: 'all', label: 'Both' },
              { id: 'w', label: 'White' },
              { id: 'b', label: 'Black' },
            ] as const
          ).map((c) => {
            const active = colorFilter === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setColorFilter(c.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  active
                    ? 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-container-high)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Two Featured Quick-Launch Modules */}
      <section aria-label="Featured training modules" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <article className="p-4 rounded-lg bg-[var(--bg-container)] border border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-sm bg-[var(--bg-container-highest)] text-[var(--accent-primary)] text-[11px] font-semibold">
                OPENINGS MODULE
              </span>
              <span className="font-mono text-xs text-[var(--text-secondary)]">Step-by-step AI</span>
            </div>
            <h2 className="font-headline text-[22px] leading-[28px] font-bold text-[var(--text-primary)]">
              Classical Openings &amp; Theory
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Master solid central development with interactive Stockfish replies and live AI explanations for every candidate move.
            </p>
            <div className="pt-1">
              <button
                onClick={() => onStartLesson(defaultOpening, 'learn')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] text-sm font-semibold hover:opacity-90 transition"
              >
                <span>Open Openings Board</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="hidden sm:grid w-28 h-28 shrink-0 rounded border border-[var(--border-subtle)] overflow-hidden grid-cols-4 grid-rows-4">
            <div className="bg-[#EEEED2]" /><div className="bg-[#769656]" /><div className="bg-[#EEEED2]" /><div className="bg-[#769656]" />
            <div className="bg-[#769656]" /><div className="bg-[#EEEED2]" /><div className="bg-[#769656]" /><div className="bg-[#EEEED2]" />
            <div className="bg-[#EEEED2]" /><div className="bg-[#BACA2B]" /><div className="bg-[#EEEED2]" /><div className="bg-[#769656]" />
            <div className="bg-[#769656]" /><div className="bg-[#EEEED2]" /><div className="bg-[#BACA2B]" /><div className="bg-[#EEEED2]" />
          </div>
        </article>

        <article className="p-4 rounded-lg bg-[var(--bg-container)] border border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-sm bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)] text-[11px] font-semibold">
                GAMBITS MODULE
              </span>
              <span className="font-mono text-xs text-[var(--accent-secondary)]">Traps &amp; Tempo</span>
            </div>
            <h2 className="font-headline text-[22px] leading-[28px] font-bold text-[var(--text-primary)]">
              Sharp Gambits &amp; Tactical Traps
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Sacrifice material for initiative. Test accepted vs. declined lines against Stockfish while AI breaks down every trap.
            </p>
            <div className="pt-1">
              <button
                onClick={() => onStartLesson(defaultGambit, 'learn')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[var(--accent-secondary)] text-[#191D16] text-sm font-semibold hover:opacity-90 transition"
              >
                <span>Enter Gambits Lab</span>
                <Zap className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="hidden sm:grid w-28 h-28 shrink-0 rounded border border-[var(--border-subtle)] overflow-hidden grid-cols-4 grid-rows-4">
            <div className="bg-[#F0D9B5]" /><div className="bg-[#B58863]" /><div className="bg-[#F0D9B5]" /><div className="bg-[#B58863]" />
            <div className="bg-[#B58863]" /><div className="bg-[#BACA2B]" /><div className="bg-[#B58863]" /><div className="bg-[#F0D9B5]" />
            <div className="bg-[#F0D9B5]" /><div className="bg-[#B58863]" /><div className="bg-[#BACA2B]" /><div className="bg-[#B58863]" />
            <div className="bg-[#B58863]" /><div className="bg-[#F0D9B5]" /><div className="bg-[#B58863]" /><div className="bg-[#F0D9B5]" />
          </div>
        </article>
      </section>

      {/* Curriculum Grid */}
      <section aria-label="Openings and gambits catalog" className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-[22px] font-bold text-[var(--text-primary)]">
            Curriculum Lines
          </h2>
          <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
            Showing {filtered.length} lines · {masteredIds.length} mastered
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
          {filtered.map((lesson) => {
            const isGambit = lesson.category === 'gambit';
            const isMastered = masteredIds.includes(lesson.id);
            const isSelected = selectedLessonId === lesson.id;

            return (
              <article
                key={lesson.id}
                className={`h-full p-4 rounded-md bg-[var(--bg-container)] border flex flex-col justify-between gap-3 transition ${
                  isSelected
                    ? 'border-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                }`}
              >
                <div className="flex flex-col gap-2">
                  <header className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-base font-semibold text-[var(--text-primary)]">
                          {lesson.name}
                        </h3>
                        {isMastered && (
                          <CheckCircle2 className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
                        )}
                      </div>
                      <p
                        className={`font-mono text-xs mt-0.5 ${
                          isGambit ? 'text-[var(--accent-secondary)]' : 'text-[var(--accent-primary)]'
                        }`}
                      >
                        {formatPreviewMoves(lesson)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-sm text-[11px] font-semibold ${
                        isGambit
                          ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                          : 'bg-[var(--bg-container-high)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {isGambit ? 'Gambit' : lesson.color === 'w' ? 'White' : 'Black'}
                    </span>
                  </header>
                  <p className="text-sm text-[var(--text-secondary)] line-clamp-2">
                    {lesson.summary}
                  </p>
                </div>

                <footer className="pt-2 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)]">
                  <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                    ECO {lesson.eco} · {lesson.color === 'w' ? 'White' : 'Black'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => onStartLesson(lesson, 'learn')}
                      className="px-2.5 py-1 rounded bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-semibold hover:border-[var(--accent-primary)] transition"
                    >
                      Learn
                    </button>
                    <button
                      onClick={() => onStartLesson(lesson, 'practice')}
                      className="px-3 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] text-xs font-semibold hover:opacity-90 transition"
                    >
                      Practice
                    </button>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { OPENING_LESSONS, getMainlineSequence } from '../data/openings';
import type { OpeningLesson } from '../types/chess';

interface CatalogListPageProps {
  kind: 'openings' | 'gambits';
  onSelect: (lesson: OpeningLesson) => void;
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

export function CatalogListPage({ kind, onSelect }: CatalogListPageProps) {
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const base = OPENING_LESSONS.filter((l) =>
      kind === 'gambits' ? l.category === 'gambit' : l.category !== 'gambit',
    );
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.eco.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q),
    );
  }, [kind, query]);

  return (
    <div className="mx-auto max-w-4xl flex flex-col gap-4">
      <div className="relative flex items-center">
        <Search className="h-4 w-4 absolute left-3.5 text-[var(--text-secondary)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={kind === 'gambits' ? 'Search gambits...' : 'Search openings...'}
          className="w-full pl-10 pr-4 py-2.5 rounded-md bg-[var(--bg-container)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
        />
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] divide-y divide-[var(--border-subtle)] overflow-hidden">
        {items.map((lesson) => (
          <button
            key={lesson.id}
            type="button"
            onClick={() => onSelect(lesson)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-container-high)] transition"
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="font-headline text-base font-semibold text-[var(--text-primary)] truncate">
                  {lesson.name}
                </span>
                <span className="shrink-0 rounded-sm bg-[var(--bg-container-highest)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {lesson.eco}
                </span>
                <span className="shrink-0 rounded-sm bg-[var(--bg-container-low)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {lesson.color === 'w' ? 'White' : 'Black'}
                </span>
              </div>
              <span className="font-mono text-xs text-[var(--text-secondary)] truncate">
                {formatLine(lesson)}
              </span>
            </div>

            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </button>
        ))}

        {items.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-[var(--text-secondary)]">
            No matching {kind === 'gambits' ? 'gambits' : 'openings'} found.
          </div>
        )}
      </div>
    </div>
  );
}

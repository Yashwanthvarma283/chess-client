import type { MoveClassification } from '../types/chess';

export interface ClassificationMeta {
  label: string;
  symbol: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  badgeHex: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  book: {
    label: 'Book',
    symbol: '📖',
    bgClass: 'bg-amber-900/50',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-600/50',
    badgeHex: '#a87538',
  },
  brilliant: {
    label: 'Brilliant',
    symbol: '!!',
    bgClass: 'bg-cyan-500/20',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-400/50',
    badgeHex: '#1baca6',
  },
  great: {
    label: 'Great',
    symbol: '!',
    bgClass: 'bg-sky-500/20',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/50',
    badgeHex: '#5c8bb0',
  },
  best: {
    label: 'Best',
    symbol: '★',
    bgClass: 'bg-emerald-500/20',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/50',
    badgeHex: '#81b64c',
  },
  excellent: {
    label: 'Excellent',
    symbol: '✓',
    bgClass: 'bg-lime-500/20',
    textClass: 'text-lime-300',
    borderClass: 'border-lime-400/50',
    badgeHex: '#96bc4b',
  },
  good: {
    label: 'Good',
    symbol: '•',
    bgClass: 'bg-teal-500/15',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-500/40',
    badgeHex: '#6fa077',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    bgClass: 'bg-yellow-500/20',
    textClass: 'text-yellow-300',
    borderClass: 'border-yellow-400/50',
    badgeHex: '#f0c15c',
  },
  mistake: {
    label: 'Mistake',
    symbol: '?',
    bgClass: 'bg-orange-500/20',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-400/50',
    badgeHex: '#e6912c',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    bgClass: 'bg-rose-500/25',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-500/60',
    badgeHex: '#ca3431',
  },
};

export function ClassificationBadge({
  classification,
  compact = false,
}: {
  classification: MoveClassification;
  compact?: boolean;
}) {
  const meta = CLASSIFICATION_META[classification];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      }`}
      title={meta.label}
    >
      <span className="font-mono font-bold">{meta.symbol}</span>
      {!compact && <span>{meta.label}</span>}
    </span>
  );
}

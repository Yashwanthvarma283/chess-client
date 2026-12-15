import type { GmCoachId } from '../types/chess';

interface GmAvatarProps {
  gmId: GmCoachId;
  size?: 'sm' | 'md' | 'lg';
  speaking?: boolean;
}

const GM_VISUAL: Record<
  GmCoachId,
  {
    bgTop: string;
    bgBottom: string;
    accent: string;
    suit: string;
    hair: string;
    piece: 'king' | 'knight' | 'queen' | 'bishop' | 'rook';
    label: string;
  }
> = {
  magnus: {
    bgTop: '#2E4323',
    bgBottom: '#1C2617',
    accent: '#81B64C',
    suit: '#222820',
    hair: '#4A3628',
    piece: 'king',
    label: 'MC',
  },
  hikaru: {
    bgTop: '#4A391A',
    bgBottom: '#261E10',
    accent: '#F0C15C',
    suit: '#242228',
    hair: '#1E1B18',
    piece: 'knight',
    label: 'HN',
  },
  vishy: {
    bgTop: '#1C3B4B',
    bgBottom: '#12222C',
    accent: '#5BB6E5',
    suit: '#1E2936',
    hair: '#2B2B30',
    piece: 'bishop',
    label: 'VA',
  },
  judit: {
    bgTop: '#4B2821',
    bgBottom: '#261411',
    accent: '#E07A5F',
    suit: '#2E1E22',
    hair: '#6B3E26',
    piece: 'queen',
    label: 'JP',
  },
  tal: {
    bgTop: '#492D17',
    bgBottom: '#24170D',
    accent: '#D9822B',
    suit: '#25211E',
    hair: '#221E1C',
    piece: 'rook',
    label: 'MT',
  },
};

export function GmAvatar({ gmId, size = 'md', speaking = false }: GmAvatarProps) {
  const v = GM_VISUAL[gmId] ?? GM_VISUAL.magnus;
  const dim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const gradId = `gm-grad-${gmId}-${size}`;

  return (
    <div
      className={`relative shrink-0 ${dim} rounded-full select-none ${
        speaking ? 'ring-2 ring-[var(--accent-primary)] ring-offset-2 ring-offset-[var(--bg-container-low)]' : ''
      }`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full rounded-full overflow-hidden border border-white/15">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={v.bgTop} />
            <stop offset="100%" stopColor={v.bgBottom} />
          </linearGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gradId})`} />

        {/* Subtle geometric chessboard corner accent */}
        <g opacity="0.16" fill={v.accent}>
          <rect x="0" y="0" width="8" height="8" />
          <rect x="8" y="8" width="8" height="8" />
          <rect x="48" y="0" width="8" height="8" />
          <rect x="56" y="8" width="8" height="8" />
        </g>

        {/* Stylized GM shoulders & silhouette */}
        <path d="M12 64 C13 48, 22 44, 32 44 C42 44, 51 48, 52 64 Z" fill={v.suit} />
        <path d="M27 44 L32 53 L37 44" fill={v.accent} opacity="0.9" />

        {/* Head silhouette */}
        <circle cx="32" cy="27" r="11" fill="#E6C3A5" />
        {/* Hair style per GM */}
        {gmId === 'judit' ? (
          <path d="M20 28 C20 15, 44 15, 44 28 C44 21, 39 17, 32 17 C25 17, 20 21, 20 28 Z" fill={v.hair} />
        ) : gmId === 'hikaru' ? (
          <path d="M21 25 C21 15, 43 14, 43 24 C38 19, 26 19, 21 25 Z" fill={v.hair} />
        ) : (
          <path d="M21 26 C21 15, 43 15, 43 26 C40 20, 24 20, 21 26 Z" fill={v.hair} />
        )}

        {/* Signature chess crown / badge overlay in lower right */}
        <circle cx="50" cy="50" r="11" fill="#1E1D1A" stroke={v.accent} strokeWidth="2" />
        <text
          x="50"
          y="53.5"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fontFamily="Red Hat Display, sans-serif"
          fill={v.accent}
        >
          {v.label}
        </text>
      </svg>

      {speaking && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -left-0.5 flex h-4 w-4 items-center justify-center gap-[1.5px] rounded-full bg-[var(--accent-primary)] px-0.5 shadow"
        >
          <span className="w-[2px] h-2.5 rounded-full bg-white animate-voice-bar-1" />
          <span className="w-[2px] h-2.5 rounded-full bg-white animate-voice-bar-2" />
          <span className="w-[2px] h-2.5 rounded-full bg-white animate-voice-bar-3" />
        </span>
      )}
    </div>
  );
}

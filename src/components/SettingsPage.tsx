import type { BoardTheme } from './ChessWorkspaceBoard';

export interface AppSettings {
  robotAutoMove: boolean;
  boardTheme: BoardTheme;
  isDark: boolean;
  showBestArrow: boolean;
  autoExplain: boolean;
  soundEnabled: boolean;
  botSkill: number;
}

interface SettingsPageProps {
  settings: AppSettings;
  onChange: (next: Partial<AppSettings>) => void;
}

export function SettingsPage({ settings, onChange }: SettingsPageProps) {
  return (
    <div className="mx-auto max-w-2xl py-2 space-y-5">
      <div>
        <h1 className="font-headline text-2xl font-bold text-[var(--text-primary)]">Settings</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          Customize your board, practice behavior, and theme preferences.
        </p>
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] divide-y divide-[var(--border-subtle)]">
        {/* Enable Robot Moves */}
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Enable Robot Moves</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Automatically play opponent responses when practicing openings and gambits.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.robotAutoMove}
            onClick={() => onChange({ robotAutoMove: !settings.robotAutoMove })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              settings.robotAutoMove ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.robotAutoMove ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Auto-Explain Moves */}
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Auto-Explain Moves</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Automatically show coach feedback after each move on the board.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoExplain}
            onClick={() => onChange({ autoExplain: !settings.autoExplain })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              settings.autoExplain ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.autoExplain ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Show AI Suggesting Arrows */}
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Suggesting Arrows</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Show or hide suggested move arrows on the chessboard.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showBestArrow}
            onClick={() => onChange({ showBestArrow: !settings.showBestArrow })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              settings.showBestArrow ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.showBestArrow ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Board Sounds */}
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Board Sounds</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Play audio cues for moves, captures, checks, and castling.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            onClick={() => onChange({ soundEnabled: !settings.soundEnabled })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              settings.soundEnabled ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Board Type */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Board Type</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Choose your preferred chessboard surface color.
            </div>
          </div>
          <div className="flex gap-2">
            {(
              [
                { id: 'green', label: 'Green', light: '#EEEED2', dark: '#769656' },
                { id: 'wood', label: 'Wood', light: '#F0D9B5', dark: '#B58863' },
                { id: 'slate', label: 'Slate', light: '#DEE3E6', dark: '#8CA2AD' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChange({ boardTheme: t.id })}
                className={`inline-flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold border transition ${
                  settings.boardTheme === t.id
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)]'
                }`}
              >
                <span className="grid grid-cols-2 w-4 h-4 rounded-xs overflow-hidden border border-black/20">
                  <span style={{ backgroundColor: t.light }} />
                  <span style={{ backgroundColor: t.dark }} />
                  <span style={{ backgroundColor: t.dark }} />
                  <span style={{ backgroundColor: t.light }} />
                </span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Appearance Theme */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Appearance</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Switch between Dark and Light interface mode.
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onChange({ isDark: true })}
              className={`rounded px-3 py-1.5 text-xs font-semibold border transition ${
                settings.isDark
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)]'
              }`}
            >
              Dark
            </button>
            <button
              type="button"
              onClick={() => onChange({ isDark: false })}
              className={`rounded px-3 py-1.5 text-xs font-semibold border transition ${
                !settings.isDark
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)]'
              }`}
            >
              Light
            </button>
          </div>
        </div>

        {/* Bot Difficulty */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Bot Strength</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Default opponent strength in Play vs Bot mode.
            </div>
          </div>
          <select
            value={settings.botSkill}
            onChange={(e) => onChange({ botSkill: Number(e.target.value) })}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
          >
            <option value={1}>Beginner (~600)</option>
            <option value={4}>Casual (~1000)</option>
            <option value={8}>Intermediate (~1450)</option>
            <option value={12}>Advanced (~1900)</option>
            <option value={16}>Master (~2350)</option>
            <option value={20}>Grandmaster (Max)</option>
          </select>
        </div>
      </div>
    </div>
  );
}

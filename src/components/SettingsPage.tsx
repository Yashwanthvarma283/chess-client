import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Trophy,
  Unlink,
  User as UserIcon,
} from 'lucide-react';
import type { BoardTheme } from './ChessWorkspaceBoard';
import { useAuth } from '../context/AuthContext';
import { connectChessCom, disconnectChessCom } from '../services/api';

export interface AppSettings {
  robotAutoMove: boolean;
  boardTheme: BoardTheme;
  isDark: boolean;
  showBestArrow: boolean;
  autoExplain: boolean;
  soundEnabled: boolean;
  botSkill: number;
}

export interface BotStrengthTier {
  skill: number;
  label: string;
  elo: string;
  accuracy: number;
}

export const BOT_STRENGTH_TIERS: BotStrengthTier[] = [
  { skill: 1, label: 'Beginner', elo: '~600 Elo', accuracy: 60 },
  { skill: 4, label: 'Casual', elo: '~1000 Elo', accuracy: 72 },
  { skill: 8, label: 'Intermediate', elo: '~1450 Elo', accuracy: 82 },
  { skill: 12, label: 'Advanced', elo: '~1900 Elo', accuracy: 89 },
  { skill: 16, label: 'Master', elo: '~2350 Elo', accuracy: 95 },
  { skill: 20, label: 'Grandmaster', elo: 'Max Elo', accuracy: 99 },
];

export function normalizeBotSkill(skill: number): number {
  let closest = BOT_STRENGTH_TIERS[0].skill;
  let bestDiff = Infinity;
  for (const t of BOT_STRENGTH_TIERS) {
    const diff = Math.abs(t.skill - skill);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = t.skill;
    }
  }
  return closest;
}

export function getBotStrengthTier(skill: number): BotStrengthTier {
  const norm = normalizeBotSkill(skill);
  return BOT_STRENGTH_TIERS.find((t) => t.skill === norm) ?? BOT_STRENGTH_TIERS[2];
}

interface SettingsPageProps {
  settings: AppSettings;
  onChange: (next: Partial<AppSettings>) => void;
  onOpenChessComGames?: () => void;
}

export function SettingsPage({ settings, onChange, onOpenChessComGames }: SettingsPageProps) {
  const { user, setUser, openAuthModal, logout } = useAuth();
  const [chessComUsername, setChessComUsername] = useState(user?.chesscom?.username ?? '');
  const [chessComBusy, setChessComBusy] = useState(false);
  const [chessComError, setChessComError] = useState<string | null>(null);
  const [chessComSuccess, setChessComSuccess] = useState<string | null>(null);

  useEffect(() => {
    setChessComUsername(user?.chesscom?.username ?? '');
  }, [user?.chesscom?.username]);

  const handleConnectChessCom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chessComUsername.trim()) return;
    setChessComError(null);
    setChessComSuccess(null);
    setChessComBusy(true);
    try {
      const res = await connectChessCom(chessComUsername.trim());
      setUser(res.user);
      setChessComSuccess(`Connected @${res.profile.username}!`);
    } catch (err) {
      setChessComError(err instanceof Error ? err.message : 'Failed to connect Chess.com');
    } finally {
      setChessComBusy(false);
    }
  };

  const handleDisconnectChessCom = async () => {
    setChessComError(null);
    setChessComSuccess(null);
    setChessComBusy(true);
    try {
      const res = await disconnectChessCom();
      setUser(res.user);
      setChessComUsername('');
    } catch (err) {
      setChessComError(err instanceof Error ? err.message : 'Failed to disconnect Chess.com');
    } finally {
      setChessComBusy(false);
    }
  };
  const [draft, setDraft] = useState<AppSettings>(() => ({
    ...settings,
    botSkill: normalizeBotSkill(settings.botSkill),
  }));
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraft({
      ...settings,
      botSkill: normalizeBotSkill(settings.botSkill),
    });
  }, [settings]);

  const normalizedSaved: AppSettings = {
    ...settings,
    botSkill: normalizeBotSkill(settings.botSkill),
  };

  const hasUnsavedChanges =
    draft.robotAutoMove !== normalizedSaved.robotAutoMove ||
    draft.autoExplain !== normalizedSaved.autoExplain ||
    draft.showBestArrow !== normalizedSaved.showBestArrow ||
    draft.soundEnabled !== normalizedSaved.soundEnabled ||
    draft.boardTheme !== normalizedSaved.boardTheme ||
    draft.isDark !== normalizedSaved.isDark ||
    draft.botSkill !== normalizedSaved.botSkill;

  const updateDraft = (patch: Partial<AppSettings>) => {
    setJustSaved(false);
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = () => {
    onChange(draft);
    setJustSaved(true);
  };

  const selectedTier = getBotStrengthTier(draft.botSkill);

  return (
    <div className="mx-auto max-w-2xl py-2 space-y-5">
      <div>
        <h1 className="font-headline text-2xl font-bold text-[var(--text-primary)]">Settings</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          Manage your account, Chess.com connection, board theme, and AI coach preferences.
        </p>
      </div>

      {/* Account & Chess.com Integration Card */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] divide-y divide-[var(--border-subtle)]">
        {/* Account Row */}
        <div className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-10 w-10 rounded-full border border-[var(--border-subtle)] object-cover shrink-0"
              />
            ) : (
              <div className="h-10 w-10 rounded-full bg-[var(--bg-container-highest)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                <UserIcon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              {user ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {user.name}
                    </span>
                    <span className="rounded bg-[var(--bg-container-highest)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-mono uppercase text-[var(--accent-primary)]">
                      {user.authProvider === 'both' ? 'Google + Email' : user.authProvider}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">{user.email}</div>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Sign in to sync &amp; import games
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Sign in with Google or email to connect your Chess.com account and save analyses.
                  </div>
                </>
              )}
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-rose-500/60 hover:text-rose-400 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3 py-1.5 text-xs font-semibold hover:opacity-90 transition"
              >
                <span>Sign Up</span>
              </button>
            </div>
          )}
        </div>

        {/* Chess.com Account Connection */}
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--accent-primary)]" />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Chess.com Account
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Connect your public Chess.com username to import your games and run Stockfish + AI Coach reviews.
              </p>
            </div>
            {user?.chesscom && (
              <a
                href={user.chesscom.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <span>@{user.chesscom.username}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {!user ? (
            <div className="rounded bg-[var(--bg-container-low)] border border-[var(--border-subtle)] px-3 py-2.5 flex items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-secondary)]">
                Sign in first to link your Chess.com profile.
              </span>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="shrink-0 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3 py-1 text-xs font-semibold hover:opacity-90"
              >
                Sign In / Google
              </button>
            </div>
          ) : (
            <>
              {user.chesscom && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {user.chesscom.avatarUrl ? (
                      <img
                        src={user.chesscom.avatarUrl}
                        alt={user.chesscom.username}
                        className="h-10 w-10 rounded border border-[var(--border-subtle)] object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded bg-[var(--bg-container-highest)] flex items-center justify-center font-bold text-[var(--accent-primary)]">
                        ♟
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {user.chesscom.title && (
                          <span className="rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[10px] font-bold text-amber-400">
                            {user.chesscom.title}
                          </span>
                        )}
                        <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {user.chesscom.displayName || user.chesscom.username}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                        {user.chesscom.ratings.rapid && (
                          <span>Rapid: <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.rapid}</strong></span>
                        )}
                        {user.chesscom.ratings.blitz && (
                          <span>Blitz: <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.blitz}</strong></span>
                        )}
                        {user.chesscom.ratings.bullet && (
                          <span>Bullet: <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.bullet}</strong></span>
                        )}
                        {user.chesscom.ratings.daily && (
                          <span>Daily: <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.daily}</strong></span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {onOpenChessComGames && (
                      <button
                        type="button"
                        onClick={onOpenChessComGames}
                        className="rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3 py-1.5 text-xs font-semibold hover:opacity-90 transition"
                      >
                        Import &amp; Analyze Games
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={chessComBusy}
                      onClick={handleDisconnectChessCom}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400 hover:border-rose-500/50 disabled:opacity-50 transition"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleConnectChessCom} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={chessComUsername}
                  onChange={(e) => {
                    setChessComUsername(e.target.value);
                    setChessComError(null);
                    setChessComSuccess(null);
                  }}
                  placeholder="Enter Chess.com username (e.g. hikaru)"
                  className="flex-1 min-w-[200px] rounded border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={chessComBusy || !chessComUsername.trim()}
                  className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition"
                >
                  {chessComBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  <span>{user.chesscom ? 'Update Username' : 'Connect Chess.com'}</span>
                </button>
              </form>

              {chessComError && (
                <p className="text-xs text-rose-400">{chessComError}</p>
              )}
              {chessComSuccess && (
                <p className="text-xs text-emerald-400">{chessComSuccess}</p>
              )}
            </>
          )}
        </div>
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
            aria-checked={draft.robotAutoMove}
            onClick={() => updateDraft({ robotAutoMove: !draft.robotAutoMove })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              draft.robotAutoMove ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                draft.robotAutoMove ? 'translate-x-6' : 'translate-x-1'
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
            aria-checked={draft.autoExplain}
            onClick={() => updateDraft({ autoExplain: !draft.autoExplain })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              draft.autoExplain ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                draft.autoExplain ? 'translate-x-6' : 'translate-x-1'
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
            aria-checked={draft.showBestArrow}
            onClick={() => updateDraft({ showBestArrow: !draft.showBestArrow })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              draft.showBestArrow ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                draft.showBestArrow ? 'translate-x-6' : 'translate-x-1'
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
            aria-checked={draft.soundEnabled}
            onClick={() => updateDraft({ soundEnabled: !draft.soundEnabled })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              draft.soundEnabled ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-container-highest)] border border-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                draft.soundEnabled ? 'translate-x-6' : 'translate-x-1'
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
                onClick={() => updateDraft({ boardTheme: t.id })}
                className={`inline-flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold border transition ${
                  draft.boardTheme === t.id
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
              onClick={() => updateDraft({ isDark: true })}
              className={`rounded px-3 py-1.5 text-xs font-semibold border transition ${
                draft.isDark
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)]'
              }`}
            >
              Dark
            </button>
            <button
              type="button"
              onClick={() => updateDraft({ isDark: false })}
              className={`rounded px-3 py-1.5 text-xs font-semibold border transition ${
                !draft.isDark
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-container-low)] text-[var(--text-primary)]'
              }`}
            >
              Light
            </button>
          </div>
        </div>

        {/* Bot Difficulty & Accuracy */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Bot Strength</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Calibrates engine Elo and target accuracy across Play vs Bot and practice responses.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={draft.botSkill}
              onChange={(e) => updateDraft({ botSkill: Number(e.target.value) })}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
            >
              {BOT_STRENGTH_TIERS.map((tier) => (
                <option key={tier.skill} value={tier.skill}>
                  {tier.label} ({tier.elo} · ~{tier.accuracy}% Accuracy)
                </option>
              ))}
            </select>
            <span className="rounded bg-[var(--bg-container-high)] border border-[var(--border-subtle)] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--accent-primary)]">
              ~{selectedTier.accuracy}% Acc
            </span>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-between gap-4 p-4 bg-[var(--bg-container-low)] rounded-b-lg">
          <div className="text-xs">
            {justSaved ? (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <Check className="h-3.5 w-3.5" />
                Settings saved and applied!
              </span>
            ) : hasUnsavedChanges ? (
              <span className="text-amber-400 font-medium">You have unsaved changes.</span>
            ) : (
              <span className="text-[var(--text-secondary)]">All settings are up to date.</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={!hasUnsavedChanges}
            className="inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 disabled:opacity-40 transition"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Save Changes</span>
          </button>
        </div>
      </div>
    </div>
  );
}

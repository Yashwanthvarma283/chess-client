import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Link2,
  Loader2,
  LogIn,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
  Unlink,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  connectChessCom,
  disconnectChessCom,
  fetchChessComGames,
  importChessComGames,
} from '../services/api';
import type { ImportedChessComGame } from '../types/chess';

interface ChessComGamesPageProps {
  onAnalyzeGame: (game: ImportedChessComGame) => void;
}

function formatArchiveLabel(archiveUrl: string): string {
  const parts = archiveUrl.split('/').filter(Boolean);
  const month = parts.pop();
  const year = parts.pop();
  if (year && month) return `${year}-${month}`;
  return archiveUrl;
}

function formatDate(unixSec: number): string {
  try {
    return new Date(unixSec * 1000).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function formatTimeControl(tc: string): string {
  if (!tc) return '';
  if (tc.includes('/')) {
    const secs = Number(tc.split('/')[1]);
    if (!Number.isNaN(secs)) return `${Math.round(secs / 86400)}d`;
  }
  const [baseStr, incStr] = tc.split('+');
  const base = Number(baseStr);
  if (Number.isNaN(base)) return tc;
  const mins = base >= 60 ? `${Math.round(base / 60)}` : `${base}s`;
  return incStr ? `${mins}+${incStr}` : `${mins} min`;
}

export function ChessComGamesPage({ onAnalyzeGame }: ChessComGamesPageProps) {
  const { user, setUser, openAuthModal } = useAuth();
  const [games, setGames] = useState<ImportedChessComGame[]>([]);
  const [archives, setArchives] = useState<string[]>([]);
  const [selectedArchive, setSelectedArchive] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [usernameInput, setUsernameInput] = useState('');
  const [showSwitchAccount, setShowSwitchAccount] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);

  const [timeFilter, setTimeFilter] = useState<string>('all');
  const [resultFilter, setResultFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Auto-sync once per page visit (or when connected username changes)
  const lastAutoSyncedUsernameRef = useRef<string | null>(null);

  const loadAndAutoSync = useCallback(
    async (username: string) => {
      setLoading(true);
      setError(null);
      try {
        const cached = await fetchChessComGames();
        setGames(cached.games);
        setArchives(cached.archives);
      } catch {
        // Proceed straight to auto-sync below
      } finally {
        setLoading(false);
      }

      // Always auto-sync latest games from Chess.com when opening this page
      setSyncing(true);
      try {
        const imported = await importChessComGames({ limit: 30 });
        setGames(imported.games);
        setArchives(imported.archives);
        setUser(imported.user);
        setStatusNote(
          `Auto-synced ${imported.importedCount} latest games from @${username}.`,
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Auto-sync from Chess.com failed',
        );
      } finally {
        setSyncing(false);
      }
    },
    [setUser],
  );

  useEffect(() => {
    const connectedName = user?.chesscom?.username;
    if (!connectedName) {
      setGames([]);
      setArchives([]);
      lastAutoSyncedUsernameRef.current = null;
      return;
    }
    if (lastAutoSyncedUsernameRef.current === connectedName) {
      return;
    }
    lastAutoSyncedUsernameRef.current = connectedName;
    void loadAndAutoSync(connectedName);
  }, [loadAndAutoSync, user?.chesscom?.username]);

  const handleSync = async (archiveUrl?: string) => {
    setSyncing(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await importChessComGames({
        archiveUrl: archiveUrl || undefined,
        limit: 30,
      });
      setGames(res.games);
      setArchives(res.archives);
      setUser(res.user);
      setStatusNote(`Synced ${res.importedCount} games from Chess.com.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setAccountBusy(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await connectChessCom(usernameInput.trim());
      lastAutoSyncedUsernameRef.current = null;
      setUser(res.user);
      setUsernameInput('');
      setShowSwitchAccount(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect Chess.com');
    } finally {
      setAccountBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setAccountBusy(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await disconnectChessCom();
      lastAutoSyncedUsernameRef.current = null;
      setUser(res.user);
      setGames([]);
      setArchives([]);
      setShowSwitchAccount(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect Chess.com');
    } finally {
      setAccountBusy(false);
    }
  };

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((g) => {
      if (timeFilter !== 'all' && g.timeClass !== timeFilter) return false;
      if (resultFilter !== 'all' && g.userResult !== resultFilter) return false;
      if (q) {
        const opp = g.userColor === 'w' ? g.black.username : g.white.username;
        const hay = `${opp} ${g.openingName} ${g.eco}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [games, resultFilter, searchQuery, timeFilter]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] p-7 text-center space-y-4">
          <Trophy className="h-10 w-10 text-[var(--accent-primary)] mx-auto" />
          <div className="space-y-1">
            <h1 className="font-headline text-2xl font-bold text-[var(--text-primary)]">
              Chess.com Account &amp; Game Analysis
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Sign in with Google or email to connect your Chess.com account, auto-sync your games, and run full Chess.com-style Stockfish 19 + AI Coach reviews.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-4 py-2 text-sm font-semibold hover:opacity-90 transition"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign In / Google</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user.chesscom) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] p-7 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-lg bg-[var(--bg-container-highest)] flex items-center justify-center text-[var(--accent-primary)]">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-headline text-xl font-bold text-[var(--text-primary)]">
                Connect Your Chess.com Account
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Link your Chess.com username once — your games will automatically sync every time you open this page.
              </p>
            </div>
          </div>

          <form onSubmit={handleConnect} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Enter Chess.com username (e.g. hikaru)"
              className="flex-1 min-w-[220px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={accountBusy || !usernameInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-4 py-2 text-sm font-semibold hover:opacity-90 disabled:opacity-40 transition"
            >
              {accountBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
              <span>Connect &amp; Sync Games</span>
            </button>
          </form>

          {error && <p className="text-xs text-rose-400">{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl py-2 space-y-4">
      {/* Dedicated Chess.com Account Card */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {user.chesscom.avatarUrl ? (
              <img
                src={user.chesscom.avatarUrl}
                alt={user.chesscom.username}
                className="h-12 w-12 rounded-lg border border-[var(--border-subtle)] object-cover"
              />
            ) : (
              <div className="h-12 w-12 rounded-lg bg-[var(--bg-container-highest)] flex items-center justify-center text-xl font-bold text-[var(--accent-primary)]">
                ♞
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {user.chesscom.title && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-400">
                    {user.chesscom.title}
                  </span>
                )}
                <h1 className="font-headline text-lg font-bold text-[var(--text-primary)] truncate">
                  {user.chesscom.displayName || user.chesscom.username}
                </h1>
                <a
                  href={user.chesscom.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-mono text-[var(--accent-primary)] hover:underline"
                >
                  @{user.chesscom.username}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {user.chesscom.countryCode && (
                  <span className="rounded bg-[var(--bg-container-high)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                    {user.chesscom.countryCode}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-3 mt-1 font-mono text-xs text-[var(--text-secondary)]">
                {user.chesscom.ratings.rapid && (
                  <span>Rapid <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.rapid}</strong></span>
                )}
                {user.chesscom.ratings.blitz && (
                  <span>Blitz <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.blitz}</strong></span>
                )}
                {user.chesscom.ratings.bullet && (
                  <span>Bullet <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.bullet}</strong></span>
                )}
                {user.chesscom.ratings.daily && (
                  <span>Daily <strong className="text-[var(--text-primary)]">{user.chesscom.ratings.daily}</strong></span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {archives.length > 0 && (
              <select
                value={selectedArchive}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedArchive(val);
                  if (val) void handleSync(val);
                }}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
                title="Import games from a specific month"
              >
                <option value="">Latest Months</option>
                {archives.slice(0, 18).map((arch) => (
                  <option key={arch} value={arch}>
                    {formatArchiveLabel(arch)}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync(selectedArchive || undefined)}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSwitchAccount((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Switch Account</span>
            </button>

            <button
              type="button"
              disabled={accountBusy}
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-400 hover:border-rose-500/50 disabled:opacity-50 transition"
            >
              <Unlink className="h-3.5 w-3.5" />
              <span>Disconnect</span>
            </button>
          </div>
        </div>

        {showSwitchAccount && (
          <form
            onSubmit={handleConnect}
            className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Enter another Chess.com username..."
              className="flex-1 min-w-[200px] rounded border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={accountBusy || !usernameInput.trim()}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition"
            >
              {accountBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
              <span>Switch &amp; Auto-Sync</span>
            </button>
          </form>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-[var(--border-subtle)] bg-[var(--bg-container)] p-0.5 text-xs">
            {(['all', 'rapid', 'blitz', 'bullet', 'daily'] as const).map((tc) => (
              <button
                key={tc}
                type="button"
                onClick={() => setTimeFilter(tc)}
                className={`px-2.5 py-1 rounded-sm font-semibold capitalize transition ${
                  timeFilter === tc
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tc}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded border border-[var(--border-subtle)] bg-[var(--bg-container)] p-0.5 text-xs">
            {(['all', 'win', 'loss', 'draw'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setResultFilter(r)}
                className={`px-2.5 py-1 rounded-sm font-semibold capitalize transition ${
                  resultFilter === r
                    ? 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {r === 'all' ? 'All Results' : `${r}s`}
              </button>
            ))}
          </div>
        </div>

        <div className="relative min-w-[220px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter opponent or opening..."
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-container)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
          {error}
        </div>
      )}
      {statusNote && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
          {statusNote}
        </div>
      )}

      {/* Games List */}
      {(loading || syncing) && games.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-10 text-center space-y-2">
          <Loader2 className="h-7 w-7 text-[var(--accent-primary)] animate-spin mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Auto-syncing games from Chess.com...
          </p>
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[var(--text-primary)]">No matching games found</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Try syncing your latest games or adjusting the filters above.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredGames.map((game) => {
            const userSide = game.userColor === 'w' ? game.white : game.black;
            const oppSide = game.userColor === 'w' ? game.black : game.white;
            const resultBadge =
              game.userResult === 'win'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                : game.userResult === 'loss'
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/40'
                  : 'bg-[var(--bg-container-highest)] text-[var(--text-secondary)] border-[var(--border-subtle)]';

            return (
              <div
                key={game.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-3.5 flex flex-wrap items-center justify-between gap-3 hover:border-[var(--accent-primary)]/60 transition"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span
                    className={`mt-0.5 shrink-0 rounded border px-2 py-0.5 font-mono text-[11px] font-bold uppercase ${resultBadge}`}
                  >
                    {game.userResult}
                  </span>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span
                        className={`inline-block w-3 h-3 rounded-xs border border-black/30 shrink-0 ${
                          game.userColor === 'w' ? 'bg-[#EEEED2]' : 'bg-[#272B24]'
                        }`}
                        title={`You played ${game.userColor === 'w' ? 'White' : 'Black'}`}
                      />
                      <span className="font-semibold text-[var(--text-primary)]">
                        You ({userSide.rating || '?'}) vs {oppSide.username} ({oppSide.rating || '?'})
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-container-high)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] capitalize">
                        <Clock className="h-3 w-3" />
                        {game.timeClass} {formatTimeControl(game.timeControl)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                      {game.eco && (
                        <span className="rounded bg-[var(--bg-container-high)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-primary)]">
                          {game.eco}
                        </span>
                      )}
                      <span className="truncate max-w-md">{game.openingName}</span>
                      <span>· {game.totalMoves} moves</span>
                      <span>· {formatDate(game.endTime)}</span>
                      {game.savedReview && (
                        <span className="rounded bg-emerald-500/15 border border-emerald-500/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                          Reviewed · W {game.savedReview.whiteAccuracy}% / B {game.savedReview.blackAccuracy}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {game.url && (
                    <a
                      href={game.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      title="View on Chess.com"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onAnalyzeGame(game)}
                    className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Analyze with Stockfish &amp; AI</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  Check,
  Clock,
  Copy,
  Flag,
  Handshake,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import { ChessWorkspaceBoard, type BoardTheme } from './ChessWorkspaceBoard';
import { playChessSound } from '../utils/sounds';
import type { RoomPublicState, TimeControl } from '../types/chess';

const TIME_CONTROLS: TimeControl[] = [
  { label: 'Unlimited (Casual)', initialSeconds: 0, incrementSeconds: 0 },
  { label: '1+0 Bullet', initialSeconds: 60, incrementSeconds: 0 },
  { label: '3+2 Blitz', initialSeconds: 180, incrementSeconds: 2 },
  { label: '5+0 Blitz', initialSeconds: 300, incrementSeconds: 0 },
  { label: '10+0 Rapid', initialSeconds: 600, incrementSeconds: 0 },
  { label: '15+10 Rapid', initialSeconds: 900, incrementSeconds: 10 },
];

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface PlayWithFriendsProps {
  initialRoomCode?: string;
  boardTheme?: BoardTheme;
  onReviewGame: (movesSan: string[], playersLabel: string) => void;
}

export function PlayWithFriends({
  initialRoomCode,
  boardTheme = 'green',
  onReviewGame,
}: PlayWithFriendsProps) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  const [playerName, setPlayerName] = useState(
    () => localStorage.getItem('chess_player_name') || 'Player',
  );
  const [joinCode, setJoinCode] = useState(initialRoomCode || '');
  const [selectedTc, setSelectedTc] = useState<TimeControl>(TIME_CONTROLS[3]);
  const [colorPref, setColorPref] = useState<'random' | 'white' | 'black'>('random');
  const [roomMode, setRoomMode] = useState<'standard' | 'friendly'>('friendly');

  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [assignedColor, setAssignedColor] = useState<'w' | 'b' | 'spectator' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [chatInput, setChatInput] = useState('');

  // Local smooth clock interpolation
  const [displayClocks, setDisplayClocks] = useState({ wMs: 0, bMs: 0 });
  const prevMoveCountRef = useRef(0);

  useEffect(() => {
    const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
    const socket = io(apiBase || undefined, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      if (initialRoomCode) {
        socket.emit(
          'room:join',
          {
            code: initialRoomCode,
            playerName: localStorage.getItem('chess_player_name') || 'Guest',
          },
          (res: { ok: boolean; room?: RoomPublicState; assignedColor?: 'w' | 'b' | 'spectator'; error?: string }) => {
            if (res.ok && res.room) {
              setRoom(res.room);
              setAssignedColor(res.assignedColor ?? 'spectator');
            } else if (res.error) {
              setErrorMsg(res.error);
            }
          },
        );
      }
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('room:state', (nextRoom: RoomPublicState) => {
      setRoom(nextRoom);
      setDisplayClocks(nextRoom.clocks);
      if (nextRoom.moves.length > prevMoveCountRef.current) {
        const last = nextRoom.moves[nextRoom.moves.length - 1];
        if (nextRoom.status === 'finished') playChessSound('gameover');
        else if (last?.san.includes('#') || last?.san.includes('+')) playChessSound('check');
        else if (last?.san.includes('x')) playChessSound('capture');
        else if (last?.san.startsWith('O-O')) playChessSound('castle');
        else playChessSound('move');
      }
      prevMoveCountRef.current = nextRoom.moves.length;
    });

    return () => {
      socket.disconnect();
    };
  }, [initialRoomCode]);

  useEffect(() => {
    localStorage.setItem('chess_player_name', playerName);
  }, [playerName]);

  useEffect(() => {
    if (!room || room.status !== 'playing' || room.timeControl.initialSeconds <= 0) return;
    const interval = setInterval(() => {
      setDisplayClocks((prev) => ({
        wMs: room.turn === 'w' ? Math.max(0, prev.wMs - 200) : prev.wMs,
        bMs: room.turn === 'b' ? Math.max(0, prev.bMs - 200) : prev.bMs,
      }));
    }, 200);
    return () => clearInterval(interval);
  }, [room]);

  const handleCreateRoom = () => {
    setErrorMsg(null);
    socketRef.current?.emit(
      'room:create',
      {
        playerName,
        timeControl: selectedTc,
        colorPreference: colorPref,
        mode: roomMode,
      },
      (res: { ok: boolean; room?: RoomPublicState; assignedColor?: 'w' | 'b'; error?: string }) => {
        if (res.ok && res.room) {
          setRoom(res.room);
          setAssignedColor(res.assignedColor ?? 'w');
          setDisplayClocks(res.room.clocks);
          prevMoveCountRef.current = 0;
        } else {
          setErrorMsg(res.error || 'Could not create room');
        }
      },
    );
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setErrorMsg(null);
    socketRef.current?.emit(
      'room:join',
      { code: joinCode.trim(), playerName },
      (res: { ok: boolean; room?: RoomPublicState; assignedColor?: 'w' | 'b' | 'spectator'; error?: string }) => {
        if (res.ok && res.room) {
          setRoom(res.room);
          setAssignedColor(res.assignedColor ?? 'spectator');
          setDisplayClocks(res.room.clocks);
          prevMoveCountRef.current = res.room.moves.length;
        } else {
          setErrorMsg(res.error || 'Could not join room');
        }
      },
    );
  };

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (!room || !socketRef.current) return false;
    socketRef.current.emit('room:move', {
      code: room.code,
      from,
      to,
      promotion,
    });
    return true;
  };

  const inviteUrl = useMemo(() => {
    if (!room) return '';
    const url = new URL(window.location.href);
    url.searchParams.set('room', room.code);
    return url.toString();
  }, [room]);

  const copyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!room) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container)] p-6">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="font-headline text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Users className="h-5 w-5 text-[var(--accent-primary)]" />
                Play with Friends
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Create a private room, share the invite link, play live with synced clocks, and review the full game with Stockfish &amp; AI Coach afterward.
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                connected
                  ? 'bg-[var(--bg-container-high)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
              }`}
            >
              {connected ? 'Realtime Connected' : 'Connecting...'}
            </span>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-400">
              {errorMsg}
            </div>
          )}

          <div className="mt-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
              Your Display Name
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={24}
              placeholder="Enter your name"
              className="w-full max-w-xs rounded border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-5 space-y-4">
              <h3 className="font-headline text-base font-bold text-[var(--text-primary)]">Create New Match</h3>

              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Time Control</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {TIME_CONTROLS.map((tc) => (
                    <button
                      key={tc.label}
                      onClick={() => setSelectedTc(tc)}
                      className={`rounded border px-2.5 py-1.5 text-xs font-medium text-left transition ${
                        selectedTc.label === tc.label
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)] font-semibold'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-container)] text-[var(--text-primary)]'
                      }`}
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Your Color</label>
                  <div className="flex gap-1">
                    {(['random', 'white', 'black'] as const).map((c) => (
                      <button
                        key={c}
                        onClick={() => setColorPref(c)}
                        className={`flex-1 rounded-sm border py-1.5 text-xs capitalize transition ${
                          colorPref === c
                            ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)] font-semibold'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-container)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Match Rules</label>
                  <div className="flex gap-1">
                    {(['friendly', 'standard'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => setRoomMode(m)}
                        className={`flex-1 rounded-sm border py-1.5 text-xs capitalize transition ${
                          roomMode === m
                            ? 'border-[var(--accent-primary)] bg-[var(--bg-container-highest)] text-[var(--accent-primary)] font-semibold'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-container)] text-[var(--text-secondary)]'
                        }`}
                        title={
                          m === 'friendly'
                            ? 'Allows takeback requests'
                            : 'Strict match rules (no takebacks)'
                        }
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={handleCreateRoom}
                disabled={!connected}
                className="w-full rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-40 transition"
              >
                Create Room &amp; Get Link
              </button>
            </div>

            <form
              onSubmit={handleJoinRoom}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-container-low)] p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <h3 className="font-headline text-base font-bold text-[var(--text-primary)]">Join a Friend’s Room</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Enter the 6-character room code shared by your friend, or open their invite URL directly.
                </p>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="e.g. X7K9P2"
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] px-3 py-2.5 font-mono text-base uppercase tracking-widest text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!connected || !joinCode.trim()}
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-container-high)] py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 transition"
              >
                Join Room
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const orientation = assignedColor === 'b' ? 'black' : 'white';
  const topColor: 'w' | 'b' = orientation === 'white' ? 'b' : 'w';
  const bottomColor: 'w' | 'b' = orientation === 'white' ? 'w' : 'b';
  const topPlayer = room.players[topColor];
  const bottomPlayer = room.players[bottomColor];
  const lastRoomMove = room.moves[room.moves.length - 1];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left: Board + Clocks */}
      <div className="lg:col-span-7 xl:col-span-7 flex flex-col items-center space-y-2.5">
        {room.status === 'waiting' && (
          <div className="w-full rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-amber-200">
                Waiting for your friend to join room <span className="font-mono text-sm">{room.code}</span>
              </p>
              <p className="text-[11px] text-amber-300/80">Share this invite link or room code:</p>
            </div>
            <button
              onClick={copyInvite}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 transition"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied Link!' : 'Copy Invite Link'}
            </button>
          </div>
        )}

        {/* Top Player Bar */}
        <div className="w-full max-w-[600px] flex items-center justify-between rounded-lg border border-stone-800 bg-[#1e1c18] px-3.5 py-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-3 w-3 rounded-full border ${
                topColor === 'w' ? 'bg-stone-100 border-stone-400' : 'bg-stone-900 border-stone-500'
              }`}
            />
            <span className="text-sm font-semibold text-stone-200">
              {topPlayer ? topPlayer.name : 'Waiting for player...'}
            </span>
            {topPlayer && !topPlayer.connected && (
              <span className="text-[10px] text-rose-400">(offline)</span>
            )}
          </div>
          {room.timeControl.initialSeconds > 0 && (
            <div
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-sm font-bold ${
                room.status === 'playing' && room.turn === topColor
                  ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                  : 'bg-stone-900 text-stone-400'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatClock(topColor === 'w' ? displayClocks.wMs : displayClocks.bMs)}
            </div>
          )}
        </div>

        <ChessWorkspaceBoard
          fen={room.fen}
          orientation={orientation}
          boardTheme={boardTheme}
          interactive={room.status === 'playing' && (assignedColor === 'w' || assignedColor === 'b')}
          allowedTurn={assignedColor === 'w' || assignedColor === 'b' ? assignedColor : undefined}
          lastMove={
            lastRoomMove
              ? { from: lastRoomMove.uci.slice(0, 2), to: lastRoomMove.uci.slice(2, 4) }
              : null
          }
          onMove={handleMove}
        />

        {/* Bottom Player Bar */}
        <div className="w-full max-w-[600px] flex items-center justify-between rounded-lg border border-stone-800 bg-[#1e1c18] px-3.5 py-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-3 w-3 rounded-full border ${
                bottomColor === 'w' ? 'bg-stone-100 border-stone-400' : 'bg-stone-900 border-stone-500'
              }`}
            />
            <span className="text-sm font-semibold text-stone-200">
              {bottomPlayer ? bottomPlayer.name : 'Waiting for player...'}
            </span>
            {assignedColor === bottomColor && (
              <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-emerald-400">
                You
              </span>
            )}
          </div>
          {room.timeControl.initialSeconds > 0 && (
            <div
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-sm font-bold ${
                room.status === 'playing' && room.turn === bottomColor
                  ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                  : 'bg-stone-900 text-stone-400'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatClock(bottomColor === 'w' ? displayClocks.wMs : displayClocks.bMs)}
            </div>
          )}
        </div>
      </div>

      {/* Right: Controls, Offers, Moves, Chat */}
      <div className="lg:col-span-5 xl:col-span-5 flex flex-col gap-3">
        <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-stone-400">Room </span>
              <span className="font-mono text-sm font-bold text-stone-100">{room.code}</span>
              <span className="ml-2 rounded bg-stone-800 px-2 py-0.5 text-[10px] uppercase text-stone-300">
                {room.mode} • {room.timeControl.label}
              </span>
            </div>
            <button
              onClick={() => {
                setRoom(null);
                setAssignedColor(null);
              }}
              className="text-xs text-stone-400 hover:text-stone-200"
            >
              Leave Room
            </button>
          </div>

          {/* Pending Offers */}
          {room.drawOfferBy && room.drawOfferBy !== assignedColor && room.status === 'playing' && (
            <div className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs">
              <span className="text-amber-200">Opponent offered a draw</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => socketRef.current?.emit('room:draw-respond', { code: room.code, accept: true })}
                  className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
                >
                  Accept
                </button>
                <button
                  onClick={() => socketRef.current?.emit('room:draw-respond', { code: room.code, accept: false })}
                  className="rounded bg-stone-700 px-2.5 py-1 text-stone-200 hover:bg-stone-600"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {room.takebackOfferBy && room.takebackOfferBy !== assignedColor && room.status === 'playing' && (
            <div className="flex items-center justify-between rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs">
              <span className="text-sky-200">Opponent requests a takeback</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => socketRef.current?.emit('room:takeback-respond', { code: room.code, accept: true })}
                  className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
                >
                  Allow
                </button>
                <button
                  onClick={() => socketRef.current?.emit('room:takeback-respond', { code: room.code, accept: false })}
                  className="rounded bg-stone-700 px-2.5 py-1 text-stone-200 hover:bg-stone-600"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {room.status === 'playing' && (assignedColor === 'w' || assignedColor === 'b') && (
            <div className="flex flex-wrap gap-2">
              {room.mode === 'friendly' && room.moves.length > 0 && (
                <button
                  onClick={() => socketRef.current?.emit('room:takeback-request', { code: room.code })}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-medium text-stone-200 hover:bg-stone-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Takeback
                </button>
              )}
              <button
                onClick={() => socketRef.current?.emit('room:draw-offer', { code: room.code })}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-medium text-stone-200 hover:bg-stone-700"
              >
                <Handshake className="h-3.5 w-3.5" />
                Offer Draw
              </button>
              <button
                onClick={() => socketRef.current?.emit('room:resign', { code: room.code })}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
              >
                <Flag className="h-3.5 w-3.5" />
                Resign
              </button>
            </div>
          )}

          {/* Finished Banner + Review & Rematch */}
          {room.status === 'finished' && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-stone-100">{room.result}</span>
                <span className="text-xs text-stone-300">{room.resultReason}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {room.moves.length > 0 && (
                  <button
                    onClick={() =>
                      onReviewGame(
                        room.moves.map((m) => m.san),
                        `${room.players.w?.name || 'White'} vs ${room.players.b?.name || 'Black'}`,
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Review with Stockfish & AI
                  </button>
                )}
                {(assignedColor === 'w' || assignedColor === 'b') && (
                  <button
                    onClick={() => socketRef.current?.emit('room:rematch', { code: room.code })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-700"
                  >
                    {room.rematchVotes.includes(assignedColor) ? 'Waiting...' : 'Rematch'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Moves List */}
        <div className="rounded-xl border border-stone-800 bg-[#1e1c18] p-3.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
            Moves ({room.moves.length})
          </h4>
          <div className="max-h-36 overflow-y-auto font-mono text-xs text-stone-300 grid grid-cols-2 gap-x-3 gap-y-1">
            {Array.from({ length: Math.ceil(room.moves.length / 2) }).map((_, i) => {
              const w = room.moves[i * 2];
              const b = room.moves[i * 2 + 1];
              return (
                <div key={i} className="col-span-2 flex items-center gap-2 rounded px-1.5 py-0.5 hover:bg-stone-800/60">
                  <span className="w-6 text-stone-500">{i + 1}.</span>
                  <span className="w-16">{w?.san}</span>
                  <span className="w-16 text-stone-400">{b?.san ?? ''}</span>
                </div>
              );
            })}
            {room.moves.length === 0 && (
              <span className="col-span-2 text-stone-500 font-sans">No moves yet.</span>
            )}
          </div>
        </div>

        {/* Match Chat */}
        <div className="flex h-60 flex-col rounded-xl border border-stone-800 bg-[#1e1c18] overflow-hidden">
          <div className="flex items-center gap-2 border-b border-stone-800 px-3.5 py-2 text-xs font-semibold text-stone-300">
            <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
            Room Chat
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
            {room.chat.map((m) => (
              <div key={m.id} className={m.color === 'system' ? 'text-stone-500 italic' : 'text-stone-200'}>
                {m.color !== 'system' && (
                  <span className="font-semibold text-emerald-300 mr-1.5">{m.sender}:</span>
                )}
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatInput.trim()) return;
              socketRef.current?.emit('room:chat', { code: room.code, text: chatInput });
              setChatInput('');
            }}
            className="flex gap-2 border-t border-stone-800 p-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Message your friend..."
              className="flex-1 rounded-md border border-stone-700 bg-[#161512] px-2.5 py-1.5 text-xs text-stone-100 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-200 hover:bg-stone-700"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

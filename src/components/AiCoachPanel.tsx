import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, Square, Zap, ArrowRight } from 'lucide-react';
import { ClassificationBadge } from './ClassificationBadge';
import type {
  CoachMessage,
  EngineLine,
  MoveEvalResult,
} from '../types/chess';

interface AiCoachPanelProps {
  messages: CoachMessage[];
  isStreaming: boolean;
  autoExplain: boolean;
  onToggleAutoExplain: (val: boolean) => void;
  onSendMessage: (text: string) => void;
  onStopStream: () => void;
  onPlaySuggestedMove?: (uciOrSan: string) => void;
  lastEvaluation?: MoveEvalResult | null;
  engineLines: EngineLine[];
  isEngineBusy: boolean;
  openingLabel?: string;
  isOnBook?: boolean;
}

const QUICK_PROMPTS = [
  'Explain this position & move',
  "Why is Stockfish's top move best?",
  "What is my middlegame plan?",
  'What traps should I watch for?',
];

export function AiCoachPanel({
  messages,
  isStreaming,
  autoExplain,
  onToggleAutoExplain,
  onSendMessage,
  onStopStream,
  onPlaySuggestedMove,
  lastEvaluation,
  engineLines,
  isEngineBusy,
  openingLabel,
  isOnBook,
}: AiCoachPanelProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed);
  };

  return (
    <div className="flex h-full min-h-[540px] flex-col overflow-hidden rounded-xl border border-stone-800 bg-[#1e1c18] shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-stone-800 bg-[#24211c] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-stone-100">AI Grandmaster Coach</h2>
              <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                Stockfish Grounded
              </span>
            </div>
            {openingLabel && (
              <p className="text-[11px] text-stone-400 truncate max-w-[230px]">
                {openingLabel}
                {typeof isOnBook === 'boolean' && (
                  <span className={`ml-1.5 ${isOnBook ? 'text-amber-400' : 'text-sky-400'}`}>
                    • {isOnBook ? 'Book' : 'Custom Line'}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        <label
          className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-700/80 bg-stone-800/70 px-2.5 py-1 text-[11px] text-stone-300 hover:border-stone-600"
          title="Automatically ask AI Coach to explain each move you make"
        >
          <input
            type="checkbox"
            checked={autoExplain}
            onChange={(e) => onToggleAutoExplain(e.target.checked)}
            className="accent-emerald-500"
          />
          <Zap className="h-3 w-3 text-amber-400" />
          <span>Auto</span>
        </label>
      </div>

      {/* Live Engine Verdict + Top Lines */}
      <div className="border-b border-stone-800/90 bg-[#191714] px-3.5 py-2.5 space-y-2">
        {lastEvaluation && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-800 bg-[#23201b] px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-stone-100">
                {lastEvaluation.moveSan}
              </span>
              <ClassificationBadge classification={lastEvaluation.classification} />
              <span className="font-mono text-[11px] text-stone-400">
                {lastEvaluation.evalBefore} → {lastEvaluation.evalAfter}
              </span>
            </div>

            {lastEvaluation.bestMoveSan &&
              lastEvaluation.bestMoveSan !== lastEvaluation.moveSan &&
              onPlaySuggestedMove && (
                <button
                  onClick={() => onPlaySuggestedMove(lastEvaluation.bestMoveUci)}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25 transition"
                >
                  <span>Best: {lastEvaluation.bestMoveSan}</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-stone-500">
            <span>Stockfish 19 Top Lines</span>
            {isEngineBusy && <span className="text-emerald-400 animate-pulse">Calculating...</span>}
          </div>
          {engineLines.length === 0 ? (
            <p className="text-xs text-stone-500">Make a move or wait for engine evaluation...</p>
          ) : (
            <div className="space-y-1">
              {engineLines.slice(0, 3).map((line) => (
                <div
                  key={line.multipv}
                  className="flex items-center gap-2 rounded bg-stone-900/70 px-2 py-1 text-xs"
                >
                  <span
                    className={`w-12 shrink-0 rounded px-1 py-0.5 text-center font-mono text-[11px] font-bold ${
                      line.winPercentWhite >= 52
                        ? 'bg-stone-200 text-stone-900'
                        : line.winPercentWhite <= 48
                          ? 'bg-stone-700 text-stone-100'
                          : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    {line.evalDisplay}
                  </span>
                  <div className="flex flex-1 items-center gap-1.5 overflow-x-auto font-mono text-[11px] text-stone-300 whitespace-nowrap">
                    {line.pvSan.slice(0, 6).map((san, idx) =>
                      idx === 0 && onPlaySuggestedMove ? (
                        <button
                          key={`${line.multipv}-${idx}`}
                          onClick={() => onPlaySuggestedMove(line.pvUci[0] || san)}
                          className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-300 hover:bg-emerald-500/30 transition"
                          title="Click to play this engine move"
                        >
                          {san}
                        </button>
                      ) : (
                        <span key={`${line.multipv}-${idx}`} className="text-stone-400">
                          {san}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-4 py-8 text-stone-400">
            <Sparkles className="h-8 w-8 text-emerald-400/70 mb-2" />
            <p className="text-sm font-medium text-stone-200">Your AI Chess Coach is ready</p>
            <p className="mt-1 text-xs text-stone-400 max-w-xs">
              Step through an opening or gambit, play any custom move, or ask a question below.
              Every answer is backed by live Stockfish lines.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-emerald-600/25 border border-emerald-500/35 text-stone-100'
                    : 'bg-[#26231f] border border-stone-800 text-stone-200'
                }`}
              >
                {msg.content || (isStreaming ? 'Thinking...' : '')}
              </div>
              {msg.role === 'assistant' && msg.model && (
                <span className="mt-1 px-1 text-[10px] text-stone-500">
                  {msg.model}
                  {msg.moveSan ? ` • on ${msg.moveSan}` : ''}
                </span>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-stone-800/80 bg-[#1a1815] px-3 py-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            disabled={isStreaming}
            onClick={() => onSendMessage(q)}
            className="shrink-0 rounded-full border border-stone-700/80 bg-stone-800/70 px-2.5 py-1 text-[11px] text-stone-300 hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-40 transition"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-stone-800 bg-[#221f1b] p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this move, gambit trap, or custom idea..."
          className="flex-1 rounded-lg border border-stone-700 bg-[#161512] px-3 py-2 text-xs text-stone-100 placeholder:text-stone-500 focus:border-emerald-500 focus:outline-none"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={onStopStream}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-600/80 text-white hover:bg-rose-500 transition"
            title="Stop response"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-40 transition"
            title="Send to AI Coach"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </form>
    </div>
  );
}

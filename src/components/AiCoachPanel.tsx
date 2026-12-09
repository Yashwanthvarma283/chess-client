import { useEffect, useRef, useState } from 'react';
import { ArrowRight, MessageSquare, Square } from 'lucide-react';
import { ClassificationBadge } from './ClassificationBadge';
import type { CoachMessage, EngineLine, MoveEvalResult } from '../types/chess';

interface AiCoachPanelProps {
  messages: CoachMessage[];
  isStreaming: boolean;
  onSendMessage: (text: string) => void;
  onStopStream: () => void;
  onPlaySuggestedMove?: (uciOrSan: string) => void;
  lastEvaluation?: MoveEvalResult | null;
  engineLines: EngineLine[];
  isEngineBusy: boolean;
  openingLabel?: string;
  isOnBook?: boolean;
  isGambitMode?: boolean;
  moveCountLabel?: string;
}

const OPENING_PROMPTS = [
  'Why this move?',
  'Show main plan',
  'Best response?',
];

const GAMBIT_PROMPTS = [
  'Show compensation',
  'What if declined?',
  'Show key trap',
];

const SECTION_STYLE: Record<string, { label: string; badgeClass: string }> = {
  VERDICT: {
    label: 'Verdict',
    badgeClass: 'bg-[var(--bg-container-highest)] text-[var(--accent-primary)]',
  },
  IDEA: {
    label: 'Idea',
    badgeClass: 'bg-[var(--bg-container-highest)] text-[var(--text-primary)]',
  },
  WATCH: {
    label: 'Watch',
    badgeClass: 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]',
  },
  NEXT: {
    label: 'Next',
    badgeClass: 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]',
  },
};

function cleanMarkdown(text: string): string {
  return text
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
}

function StructuredCoachBody({
  content,
  isStreaming,
  onPlaySuggestedMove,
}: {
  content: string;
  isStreaming: boolean;
  onPlaySuggestedMove?: (uciOrSan: string) => void;
}) {
  if (!content) {
    return <p className="text-sm text-[var(--text-secondary)]">{isStreaming ? 'Thinking...' : ''}</p>;
  }

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const structured = lines
    .map((line) => {
      const m = line.match(/^(VERDICT|IDEA|WATCH|NEXT)\s*:\s*(.+)$/i);
      if (!m) return null;
      return { key: m[1].toUpperCase(), text: cleanMarkdown(m[2]) };
    })
    .filter((item): item is { key: string; text: string } => item !== null);

  if (structured.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
        {cleanMarkdown(content)}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 pt-0.5">
      {structured.map((item, idx) => {
        const meta = SECTION_STYLE[item.key] ?? SECTION_STYLE.IDEA;
        const nextMoveMatch =
          item.key === 'NEXT'
            ? item.text.match(/^(?:\d+\.{1,3}\s*)?(O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)/)
            : null;
        const suggestedSan = nextMoveMatch ? nextMoveMatch[1] : null;

        return (
          <div
            key={`${item.key}-${idx}`}
            className="flex items-start gap-2 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] px-2.5 py-1.5"
          >
            <span
              className={`mt-0.5 shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
            <p className="flex-1 text-[13px] leading-snug text-[var(--text-primary)]">
              {item.text}
            </p>
            {suggestedSan && onPlaySuggestedMove && (
              <button
                type="button"
                onClick={() => onPlaySuggestedMove(suggestedSan)}
                className="shrink-0 rounded px-2 py-0.5 font-mono text-[11px] font-bold bg-[var(--bg-container-highest)] text-[var(--accent-primary)] border border-[var(--accent-primary)] hover:opacity-90 transition"
                title={`Play ${suggestedSan}`}
              >
                Play {suggestedSan}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AiCoachPanel({
  messages,
  isStreaming,
  onSendMessage,
  onStopStream,
  onPlaySuggestedMove,
  lastEvaluation,
  engineLines,
  isEngineBusy,
  openingLabel,
  isOnBook,
  isGambitMode = false,
  moveCountLabel,
}: AiCoachPanelProps) {
  const [input, setInput] = useState('');
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Scroll only the internal chat container — never the page window
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isStreaming]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const quickPrompts = isGambitMode ? GAMBIT_PROMPTS : OPENING_PROMPTS;

  return (
    <aside
      aria-label="Coach"
      className="flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-lg bg-[var(--bg-container)] border border-[var(--border-subtle)]"
    >
      {/* Coach Header */}
      <div className="shrink-0 px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${
              isGambitMode
                ? 'bg-[var(--accent-secondary)] text-[#191D16]'
                : 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <h2 className="font-headline text-base font-semibold text-[var(--text-primary)] truncate">
              Coach
            </h2>
            {openingLabel && (
              <span
                className={`text-xs truncate ${
                  isGambitMode ? 'text-[var(--accent-secondary)]' : 'text-[var(--accent-primary)]'
                }`}
              >
                {openingLabel}
                {typeof isOnBook === 'boolean' && (
                  <span className="ml-1.5 opacity-85">• {isOnBook ? 'Book' : 'Custom'}</span>
                )}
              </span>
            )}
          </div>
        </div>

        {moveCountLabel && (
          <span
            className={`shrink-0 px-2 py-0.5 rounded-sm font-mono text-xs ${
              isGambitMode
                ? 'bg-[var(--accent-secondary-container)] text-[var(--accent-on-secondary-container)]'
                : 'bg-[var(--bg-container-high)] text-[var(--text-secondary)]'
            }`}
          >
            {moveCountLabel}
          </span>
        )}
      </div>

      {/* Live Move Verdict & Top Lines */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-container-low)] px-3.5 py-2 space-y-1.5">
        {lastEvaluation && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-[var(--bg-container-high)] border border-[var(--border-subtle)] px-2.5 py-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                {lastEvaluation.moveSan}
              </span>
              <ClassificationBadge classification={lastEvaluation.classification} />
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                {lastEvaluation.evalBefore} → {lastEvaluation.evalAfter}
              </span>
            </div>

            {lastEvaluation.bestMoveSan &&
              lastEvaluation.bestMoveSan !== lastEvaluation.moveSan &&
              onPlaySuggestedMove && (
                <button
                  onClick={() => onPlaySuggestedMove(lastEvaluation.bestMoveUci)}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 transition"
                >
                  <span>Best: {lastEvaluation.bestMoveSan}</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <span>Best Lines</span>
            {isEngineBusy && (
              <span className="text-[var(--accent-primary)] animate-pulse">Calculating...</span>
            )}
          </div>
          {engineLines.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Play a move to evaluate...</p>
          ) : (
            <div className="space-y-1">
              {engineLines.slice(0, 2).map((line) => (
                <div
                  key={line.multipv}
                  className="flex items-center gap-2 rounded bg-[var(--bg-container)] border border-[var(--border-subtle)] px-2 py-1 text-xs"
                >
                  <span
                    className={`w-11 shrink-0 rounded-sm px-1 py-0.5 text-center font-mono text-[11px] font-bold ${
                      line.winPercentWhite >= 52
                        ? 'bg-[#EEEED2] text-[#191D16]'
                        : line.winPercentWhite <= 48
                          ? 'bg-[#272B24] text-[#E1E4D9]'
                          : 'bg-[var(--bg-container-highest)] text-[var(--text-primary)]'
                    }`}
                  >
                    {line.evalDisplay}
                  </span>
                  <div className="flex flex-1 items-center gap-1.5 overflow-x-auto font-mono text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                    {line.pvSan.slice(0, 6).map((san, idx) =>
                      idx === 0 && onPlaySuggestedMove ? (
                        <button
                          key={`${line.multipv}-${idx}`}
                          onClick={() => onPlaySuggestedMove(line.pvUci[0] || san)}
                          className="rounded-sm bg-[var(--bg-container-highest)] px-1.5 py-0.5 font-semibold text-[var(--accent-primary)] hover:underline transition"
                          title="Play suggested move"
                        >
                          {san}
                        </button>
                      ) : (
                        <span key={`${line.multipv}-${idx}`}>{san}</span>
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Internal Scrolling Chat Thread */}
      <div
        ref={chatScrollRef}
        className="flex-1 min-h-0 p-3.5 flex flex-col gap-2.5 overflow-y-auto"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-4 py-6 text-[var(--text-secondary)]">
            <p className="text-sm font-semibold text-[var(--text-primary)]">Ready to coach</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-xs">
              Make a move on the board or ask a question below.
            </p>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === 'user' ? (
              <div
                key={msg.id}
                className="p-2.5 rounded-md bg-[var(--bg-container-low)] border border-[var(--border-subtle)] flex flex-col gap-1 self-end max-w-[88%]"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  You
                </span>
                <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">
                  {msg.content}
                </p>
              </div>
            ) : (
              <div
                key={msg.id}
                className="p-2.5 rounded-md bg-[var(--bg-container-high)] border border-[var(--border-subtle)] flex flex-col gap-1"
              >
                <span
                  className={`text-[11px] font-semibold ${
                    isGambitMode ? 'text-[var(--accent-secondary)]' : 'text-[var(--accent-primary)]'
                  }`}
                >
                  Coach{msg.moveSan ? ` · ${msg.moveSan}` : ''}
                </span>
                <StructuredCoachBody
                  content={msg.content}
                  isStreaming={isStreaming}
                  onPlaySuggestedMove={onPlaySuggestedMove}
                />
                {msg.actionsExecuted && msg.actionsExecuted.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {msg.actionsExecuted.map((label, idx) => (
                      <span
                        key={idx}
                        className="rounded-sm bg-[var(--bg-container)] border border-[var(--accent-primary)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-primary)]"
                      >
                        ✓ {label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ),
          )
        )}
      </div>

      {/* Quick Prompts + Chat Input */}
      <div className="shrink-0 p-3 border-t border-[var(--border-subtle)] flex flex-col gap-2 bg-[var(--bg-container-low)]">
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isStreaming}
              onClick={() => onSendMessage(q)}
              className="px-2.5 py-1 rounded-full bg-[var(--bg-container-high)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-[11px] font-semibold disabled:opacity-40 transition"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about this position..."
            className="flex-1 px-3 py-1.5 rounded bg-[var(--bg-container-highest)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStream}
              className="px-3 py-1.5 rounded bg-rose-600 text-white hover:bg-rose-500 font-semibold text-sm inline-flex items-center"
              title="Stop response"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="px-4 py-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:opacity-90 font-semibold text-sm disabled:opacity-40 transition"
            >
              Ask
            </button>
          )}
        </form>
      </div>
    </aside>
  );
}

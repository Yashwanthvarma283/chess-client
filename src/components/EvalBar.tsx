interface EvalBarProps {
  winPercentWhite: number;
  evalDisplay: string;
  flipped?: boolean;
  isEvaluating?: boolean;
}

export function EvalBar({
  winPercentWhite,
  evalDisplay,
  flipped = false,
  isEvaluating = false,
}: EvalBarProps) {
  const clampedWhite = Math.max(3, Math.min(97, winPercentWhite));
  const whiteWinning = winPercentWhite >= 50;

  return (
    <div
      className="relative flex h-full w-7 shrink-0 flex-col overflow-hidden rounded-md border border-stone-700/80 bg-[#262421] select-none shadow-inner"
      title={`Evaluation: ${evalDisplay} (White win%: ${winPercentWhite.toFixed(1)}%)`}
    >
      {flipped ? (
        <>
          <div
            className="w-full bg-[#e8e6e1] transition-all duration-300 ease-out"
            style={{ height: `${clampedWhite}%` }}
          />
          <div className="flex-1 w-full bg-[#22201d] transition-all duration-300 ease-out" />
        </>
      ) : (
        <>
          <div
            className="w-full bg-[#22201d] transition-all duration-300 ease-out"
            style={{ height: `${100 - clampedWhite}%` }}
          />
          <div className="flex-1 w-full bg-[#e8e6e1] transition-all duration-300 ease-out" />
        </>
      )}

      {/* Score readout pinned to winning side */}
      <span
        className={`pointer-events-none absolute left-0 right-0 text-center font-mono text-[10px] font-bold tracking-tight ${
          flipped
            ? whiteWinning
              ? 'top-1 text-stone-900'
              : 'bottom-1 text-stone-100'
            : whiteWinning
              ? 'bottom-1 text-stone-900'
              : 'top-1 text-stone-100'
        }`}
      >
        {evalDisplay.replace('+', '')}
      </span>

      {isEvaluating && (
        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
        </span>
      )}
    </div>
  );
}

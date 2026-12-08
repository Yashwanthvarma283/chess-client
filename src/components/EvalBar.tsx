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
      className="relative flex h-full w-7 shrink-0 flex-col overflow-hidden rounded border border-[var(--border-subtle)] bg-[#191D16] select-none"
      title={`Evaluation: ${evalDisplay} (White win%: ${winPercentWhite.toFixed(1)}%)`}
    >
      {flipped ? (
        <>
          <div
            className="w-full bg-[#EEEED2] transition-all duration-300 ease-out"
            style={{ height: `${clampedWhite}%` }}
          />
          <div className="flex-1 w-full bg-[#22261E] transition-all duration-300 ease-out" />
        </>
      ) : (
        <>
          <div
            className="w-full bg-[#22261E] transition-all duration-300 ease-out"
            style={{ height: `${100 - clampedWhite}%` }}
          />
          <div className="flex-1 w-full bg-[#EEEED2] transition-all duration-300 ease-out" />
        </>
      )}

      <span
        className={`pointer-events-none absolute left-0 right-0 text-center font-mono text-[10px] font-bold tracking-tight ${
          flipped
            ? whiteWinning
              ? 'top-1 text-[#191D16]'
              : 'bottom-1 text-[#E1E4D9]'
            : whiteWinning
              ? 'bottom-1 text-[#191D16]'
              : 'top-1 text-[#E1E4D9]'
        }`}
      >
        {evalDisplay.replace('+', '')}
      </span>

      {isEvaluating && (
        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center">
          <span className="h-1.5 w-1.5 rounded-full bg-[#81B64C] animate-ping" />
        </span>
      )}
    </div>
  );
}

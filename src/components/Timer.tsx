/** Segundo a anunciar no aria-live: múltiplos de 10 e cada um dos últimos 5 (PRD §8). */
function announcedSecond(secondsLeft: number): number {
  return secondsLeft <= 5 ? secondsLeft : Math.ceil(secondsLeft / 10) * 10;
}

export function Timer({ timeLeftMs, durationMs }: { timeLeftMs: number; durationMs: number }) {
  const secondsLeft = Math.ceil(timeLeftMs / 1000);
  const percent = (timeLeftMs / durationMs) * 100;
  const urgent = secondsLeft <= 5;
  const announced = announcedSecond(secondsLeft);

  return (
    <div className="flex items-center gap-3">
      <div
        className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
        aria-hidden="true"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-100 ease-linear ${
            urgent ? 'bg-rose-600 dark:bg-rose-400' : 'bg-indigo-600 dark:bg-indigo-400'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span
        className={`w-12 text-right font-mono text-lg font-semibold tabular-nums ${
          urgent ? 'text-rose-700 dark:text-rose-300' : ''
        }`}
        aria-hidden="true"
      >
        {secondsLeft}s
      </span>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {announced > 0 && announced < durationMs / 1000 ? `${announced} segundos restantes` : ''}
      </span>
    </div>
  );
}

const base =
  'flex min-h-16 flex-1 flex-col items-center justify-center rounded-2xl px-4 py-3 text-lg font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export function AnswerButtons({
  disabled,
  onAnswer,
}: {
  disabled: boolean;
  onAnswer: (value: boolean) => void;
}) {
  return (
    <div className="mt-6 flex gap-3">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onAnswer(true)}
        aria-keyshortcuts="V ArrowLeft"
        className={`${base} bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-300 dark:text-slate-950 dark:hover:bg-emerald-200`}
      >
        Verdadeiro
        <kbd className="text-xs font-normal opacity-80" aria-hidden="true">
          V ou ←
        </kbd>
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onAnswer(false)}
        aria-keyshortcuts="F ArrowRight"
        className={`${base} bg-rose-700 text-white hover:bg-rose-800 dark:bg-rose-300 dark:text-slate-950 dark:hover:bg-rose-200`}
      >
        Falso
        <kbd className="text-xs font-normal opacity-80" aria-hidden="true">
          F ou →
        </kbd>
      </button>
    </div>
  );
}

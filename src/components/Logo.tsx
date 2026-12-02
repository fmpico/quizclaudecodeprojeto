/** Logo do quiz: símbolo V/F (igual a public/favicon.svg) + nome. `large` é a versão da Home. */
export function Logo({ large = false }: { large?: boolean }) {
  return (
    <span className={`inline-flex items-center ${large ? 'gap-3 sm:gap-5' : 'gap-2'}`}>
      <svg
        viewBox="0 0 64 64"
        aria-hidden="true"
        className={`shrink-0 ${large ? 'size-16 sm:size-28' : 'size-9'}`}
      >
        <rect width="64" height="64" rx="14" fill="#4338ca" />
        <path
          d="M14 33l9 9 17-20"
          fill="none"
          stroke="#fff"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M42 34l10 10M52 34L42 44"
          fill="none"
          stroke="#fda4af"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`flex flex-col font-black tracking-tight ${
          large ? 'text-4xl leading-none sm:text-6xl sm:leading-none' : 'text-base leading-none'
        }`}
      >
        <span className="tracking-widest">Quiz</span>{' '}
        <span className="whitespace-nowrap text-indigo-700 dark:text-indigo-300">Claude Code</span>
      </span>
    </span>
  );
}

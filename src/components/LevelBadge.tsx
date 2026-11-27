import { LEVEL_INFO } from '../domain/levels';
import type { GameLevel } from '../domain/types';

const COLORS: Record<GameLevel, string> = {
  iniciante: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100',
  intermediario: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
  avancado: 'bg-rose-100 text-rose-900 dark:bg-rose-900 dark:text-rose-100',
  misto: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-900 dark:text-indigo-100',
};

export function LevelBadge({ level }: { level: GameLevel }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${COLORS[level]}`}>
      {LEVEL_INFO[level].label}
    </span>
  );
}

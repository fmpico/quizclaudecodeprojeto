import { useTheme } from '../hooks/useTheme';
import type { Theme } from '../services/storage';

const NEXT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const LABEL: Record<Theme, string> = { system: 'Sistema', light: 'Claro', dark: 'Escuro' };
const ICON: Record<Theme, string> = { system: '🖥️', light: '☀️', dark: '🌙' };

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT[theme])}
      className="inline-flex min-h-12 min-w-12 items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      aria-label={`Tema: ${LABEL[theme]}. Mudar para ${LABEL[NEXT[theme]]}`}
    >
      <span aria-hidden="true">{ICON[theme]}</span>
      <span className="hidden sm:inline">{LABEL[theme]}</span>
    </button>
  );
}

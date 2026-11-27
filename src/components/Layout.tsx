import { Link, Outlet } from 'react-router-dom';
import { ThemeToggle } from './ThemeToggle';

export function Layout() {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
        <Link
          to="/"
          className="inline-flex min-h-12 items-center rounded-lg font-bold tracking-tight"
        >
          Quiz Claude Code
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-12">
        <Outlet />
      </main>
    </div>
  );
}

import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './ErrorBoundary';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export function Layout() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
        {!isHome && (
          <Link to="/" className="inline-flex min-h-12 items-center rounded-lg">
            <Logo />
          </Link>
        )}
        <nav aria-label="Principal" className="ml-auto flex items-center gap-1">
          <NavLink
            to="/ranking"
            className="inline-flex min-h-12 items-center rounded-xl px-3 font-medium text-slate-700 hover:bg-slate-100 aria-[current=page]:text-indigo-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:aria-[current=page]:text-indigo-300"
          >
            <span aria-hidden="true">🏆&nbsp;</span>Ranking
          </NavLink>
          <ThemeToggle />
        </nav>
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-12">
        {isHome && (
          <div className="flex justify-center py-4">
            <Logo large />
          </div>
        )}
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeading } from '../components/PageHeading';
import { btnSecondary, card, muted } from '../components/ui';
import type { LeaderboardEntry } from '../domain/leaderboard';
import { formatDuration, LEVEL_INFO } from '../domain/levels';
import { GAME_LEVELS, type GameLevel } from '../domain/types';
import { errorMessage } from '../services/leaderboard';
import { useLeaderboard } from '../state/LeaderboardContext';
import { useQuiz } from '../state/QuizContext';

type Result = { key: string; entries: LeaderboardEntry[] } | { key: string; error: string };

function parseLevel(value: string | null): GameLevel {
  return GAME_LEVELS.includes(value as GameLevel) ? (value as GameLevel) : 'iniciante';
}

export default function Leaderboard() {
  const service = useLeaderboard();
  const { state } = useQuiz();
  const [params, setParams] = useSearchParams();
  const level = parseLevel(params.get('nivel'));
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const tabRefs = useRef<Partial<Record<GameLevel, HTMLButtonElement | null>>>({});

  const requestKey = `${level}:${attempt}`;
  const loading = result?.key !== requestKey;

  useEffect(() => {
    let cancelled = false;
    service.top(level, 10).then(
      (entries) => !cancelled && setResult({ key: requestKey, entries }),
      (error: unknown) => !cancelled && setResult({ key: requestKey, error: errorMessage(error) }),
    );
    return () => {
      cancelled = true;
    };
  }, [service, level, requestKey]);

  const selectLevel = (next: GameLevel, focus = false) => {
    setParams({ nivel: next }, { replace: true });
    if (focus) tabRefs.current[next]?.focus();
  };

  const onTabKeyDown = (event: KeyboardEvent) => {
    const i = GAME_LEVELS.indexOf(level);
    const moves: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      Home: 0,
      End: GAME_LEVELS.length - 1,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const n = GAME_LEVELS.length;
    selectLevel(GAME_LEVELS[(target + n) % n]!, true);
  };

  const mine = state.status === 'finished' && state.level === level ? state.submitted : null;
  const entries = !loading && result && 'entries' in result ? result.entries : [];
  const mineInTop = mine !== null && entries.some((e) => e.id === mine.id);

  return (
    <>
      <title>Ranking — Quiz Claude Code</title>
      <div className="pt-4">
        <PageHeading focus={false}>Ranking</PageHeading>
        {service.kind === 'local' && (
          <p className={`mt-2 text-sm ${muted}`}>
            Ranking local: mostra só as partidas enviadas neste navegador.
          </p>
        )}
      </div>

      <div role="tablist" aria-label="Nível" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {GAME_LEVELS.map((l) => (
          <button
            key={l}
            onKeyDown={onTabKeyDown}
            ref={(el) => {
              tabRefs.current[l] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${l}`}
            aria-selected={l === level}
            aria-controls="ranking-panel"
            tabIndex={l === level ? 0 : -1}
            onClick={() => selectLevel(l)}
            className={`min-h-12 rounded-xl px-3 font-semibold ${
              l === level
                ? 'bg-indigo-700 text-white dark:bg-indigo-300 dark:text-slate-950'
                : 'bg-white text-slate-800 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {LEVEL_INFO[l].label}
          </button>
        ))}
      </div>

      <div
        id="ranking-panel"
        role="tabpanel"
        aria-labelledby={`tab-${level}`}
        aria-busy={loading}
        className="mt-4"
      >
        {loading ? (
          <p className={muted}>Carregando ranking…</p>
        ) : result && 'error' in result ? (
          <div className={card} role="alert">
            <p>{result.error}</p>
            <button
              type="button"
              onClick={() => setAttempt((a) => a + 1)}
              className={`${btnSecondary} mt-3`}
            >
              Tentar novamente
            </button>
          </div>
        ) : entries.length === 0 ? (
          <p className={muted}>Ninguém enviou pontuação neste nível ainda. Seja o primeiro!</p>
        ) : (
          <ol className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {entries.map((entry, i) => {
              const isMine = entry.id === mine?.id;
              return (
                <li
                  key={entry.id}
                  aria-current={isMine ? 'true' : undefined}
                  className={`flex items-center gap-3 px-4 py-3 ${
                    isMine ? 'bg-indigo-50 font-semibold dark:bg-indigo-950' : ''
                  }`}
                >
                  <span className="w-8 text-right font-mono tabular-nums">{i + 1}º</span>
                  <span className="flex-1 truncate">
                    {entry.nickname}
                    {isMine && <span className="ml-2 text-sm">(você)</span>}
                  </span>
                  <span className="text-right">
                    <span className="block font-bold tabular-nums">{entry.score} pts</span>
                    <span className={`block text-xs ${muted}`}>
                      {entry.correct}/10 · {formatDuration(entry.totalTimeMs)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {!loading && mine && !mineInTop && (
          <p className="mt-3 font-medium">
            Sua posição neste nível: <strong>#{mine.rank}</strong>
          </p>
        )}
      </div>
    </>
  );
}

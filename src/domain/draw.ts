import { compositionFor } from './scoring';
import {
  QUESTIONS_PER_GAME,
  type GameLevel,
  type HistoryEntry,
  type Level,
  type Question,
} from './types';

export type Rng = () => number;

export const MIN_TRUE = 4;
export const MAX_TRUE = 6;

/** Fisher-Yates; não altera o array original. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** IDs das últimas `games` partidas do mesmo nível (histórico com a mais recente primeiro). */
export function recentQuestionIds(
  history: readonly HistoryEntry[],
  gameLevel: GameLevel,
  games = 2,
): Set<string> {
  return new Set(
    history
      .filter((h) => h.level === gameLevel)
      .slice(0, games)
      .flatMap((h) => h.questionIds),
  );
}

interface LevelPick {
  selected: Question[];
  /** Não sorteadas, em ordem de preferência (não recentes primeiro). */
  remaining: Question[];
}

/**
 * Sorteia as perguntas de uma partida: 10 distintas (4/3/3 no misto), entre 4 e 6
 * verdadeiras e evitando as perguntas recentes quando o banco permite.
 */
export function drawQuestions(
  bank: readonly Question[],
  gameLevel: GameLevel,
  options: { recentIds?: ReadonlySet<string>; rng?: Rng } = {},
): Question[] {
  const { recentIds = new Set<string>(), rng = Math.random } = options;

  const picks: LevelPick[] = Object.entries(compositionFor(gameLevel)).map(([level, count]) => {
    const pool = bank.filter((q) => q.level === (level as Level));
    if (pool.length < count) {
      throw new Error(`Banco insuficiente para o nível ${level}: ${pool.length} < ${count}`);
    }
    const fresh = shuffle(
      pool.filter((q) => !recentIds.has(q.id)),
      rng,
    );
    const stale = shuffle(
      pool.filter((q) => recentIds.has(q.id)),
      rng,
    );
    const ordered = [...fresh, ...stale];
    return { selected: ordered.slice(0, count), remaining: ordered.slice(count) };
  });

  balanceTrueFalse(picks);

  const questions = shuffle(
    picks.flatMap((p) => p.selected),
    rng,
  );
  if (questions.length !== QUESTIONS_PER_GAME) {
    throw new Error(`Sorteio gerou ${questions.length} perguntas`);
  }
  return questions;
}

/** Troca perguntas dentro do mesmo nível até o total de verdadeiras ficar em [4, 6]. */
function balanceTrueFalse(picks: LevelPick[]): void {
  let trues = picks.reduce((n, p) => n + p.selected.filter((q) => q.answer).length, 0);

  while (trues < MIN_TRUE || trues > MAX_TRUE) {
    const tooMany = trues > MAX_TRUE;
    const swapped = picks.some((pick) => {
      const outIdx = findLastIndex(pick.selected, (q) => q.answer === tooMany);
      const inIdx = pick.remaining.findIndex((q) => q.answer !== tooMany);
      if (outIdx === -1 || inIdx === -1) return false;
      const [incoming] = pick.remaining.splice(inIdx, 1);
      const [outgoing] = pick.selected.splice(outIdx, 1, incoming!);
      pick.remaining.push(outgoing!);
      return true;
    });
    if (!swapped) return; // o banco não permite balancear
    trues += tooMany ? -1 : 1;
  }
}

function findLastIndex<T>(items: readonly T[], predicate: (item: T) => boolean): number {
  for (let i = items.length - 1; i >= 0; i--) {
    if (predicate(items[i]!)) return i;
  }
  return -1;
}

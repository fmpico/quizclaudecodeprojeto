import { validateNickname } from './nickname';
import { BASE_POINTS, maxScore } from './scoring';
import { GAME_LEVELS, QUESTIONS_PER_GAME, type GameLevel } from './types';

export interface ScoreSubmission {
  nickname: string;
  level: GameLevel;
  score: number;
  correct: number;
  totalTimeMs: number;
}

export interface LeaderboardEntry extends ScoreSubmission {
  id: string;
  createdAt: string;
}

export interface SubmitResult {
  id: string;
  /** Posição (1 = primeiro) no ranking do nível. */
  rank: number;
}

export const TOTAL_TIME_RANGE_MS = [1_000, 300_000] as const;

/** Menor e maior base possíveis por nível (no misto: 10 e 30). Espelha a RPC submit_score. */
function baseRange(level: GameLevel): [number, number] {
  if (level === 'misto') return [BASE_POINTS.iniciante, BASE_POINTS.avancado];
  return [BASE_POINTS[level], BASE_POINTS[level]];
}

/**
 * Validação de plausibilidade do envio, igual à feita no servidor
 * (supabase/migrations/001_scores.sql). Retorna a mensagem de erro ou null.
 */
export function validateSubmission(s: ScoreSubmission): string | null {
  const nick = validateNickname(s.nickname);
  if (!nick.ok) return nick.error;
  if (!GAME_LEVELS.includes(s.level)) return 'Nível inválido.';
  const ints = [s.score, s.correct, s.totalTimeMs];
  if (!ints.every(Number.isInteger)) return 'Pontuação inválida.';
  const [minBase, maxBase] = baseRange(s.level);
  if (
    s.correct < 0 ||
    s.correct > QUESTIONS_PER_GAME ||
    s.score < 0 ||
    s.score > maxScore(s.level) ||
    s.score > s.correct * maxBase * 1.5 ||
    s.score < s.correct * minBase
  ) {
    return 'Pontuação inválida.';
  }
  if (s.totalTimeMs < TOTAL_TIME_RANGE_MS[0] || s.totalTimeMs > TOTAL_TIME_RANGE_MS[1]) {
    return 'Tempo total inválido.';
  }
  return null;
}

/** Ordenação do ranking: maior pontuação → menor tempo → mais antigo. */
export function compareEntries(
  a: Pick<LeaderboardEntry, 'score' | 'totalTimeMs' | 'createdAt'>,
  b: Pick<LeaderboardEntry, 'score' | 'totalTimeMs' | 'createdAt'>,
): number {
  return (
    b.score - a.score || a.totalTimeMs - b.totalTimeMs || a.createdAt.localeCompare(b.createdAt)
  );
}

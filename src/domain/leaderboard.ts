import { validateNickname } from './nickname';
import { BASE_POINTS, compositionFor, maxScore } from './scoring';
import {
  GAME_LEVELS,
  QUESTION_TIME_MS,
  QUESTIONS_PER_GAME,
  type GameLevel,
  type Level,
} from './types';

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

/**
 * Tempo total aceito: no mínimo 500 ms por pergunta (ninguém lê e responde 10 afirmações em
 * menos de 5 s) e no máximo 10 × 30 s.
 */
export const TOTAL_TIME_RANGE_MS = [5_000, QUESTIONS_PER_GAME * QUESTION_TIME_MS] as const;

/** Menor e maior base possíveis por nível (no misto: 10 e 30). Espelha a RPC submit_score. */
function baseRange(level: GameLevel): [number, number] {
  if (level === 'misto') return [BASE_POINTS.iniciante, BASE_POINTS.avancado];
  return [BASE_POINTS[level], BASE_POINTS[level]];
}

/**
 * Maior pontuação possível para `correct` acertos num tempo total `totalTimeMs`.
 *
 * Cada acerto vale `base + round(base × 0,5 × t / 30s)`, com `t` = tempo restante, e
 * `round(x) ≤ x + 0,5`. O tempo restante somado dos acertos é no máximo
 * `acertos × 30s − max(0, tempoTotal − erros × 30s)`, pois cada erro/tempo esgotado consome
 * no máximo 30 s. Logo a pontuação não passa de
 * `somaDasMaioresBases(acertos) + baseMax × 0,5 × tempoRestante / 30s + 0,5 × acertos`,
 * onde no misto (4×10, 3×20, 3×30) os acertos valem no máximo as bases mais altas.
 * Mesma fórmula da RPC submit_score.
 */
export function maxScoreForTime(level: GameLevel, correct: number, totalTimeMs: number): number {
  const [, maxBase] = baseRange(level);
  const wrong = QUESTIONS_PER_GAME - correct;
  const timeLeftSum =
    correct * QUESTION_TIME_MS - Math.max(0, totalTimeMs - wrong * QUESTION_TIME_MS);
  return (
    topBaseSum(level, correct) + (maxBase * 0.5 * timeLeftSum) / QUESTION_TIME_MS + 0.5 * correct
  );
}

/** Soma das `count` maiores bases da composição do nível (no misto: 30,30,30,20,20,20,10…). */
function topBaseSum(level: GameLevel, count: number): number {
  return Object.entries(compositionFor(level))
    .flatMap(([l, n]) => Array<number>(n).fill(BASE_POINTS[l as Level]))
    .sort((a, b) => b - a)
    .slice(0, count)
    .reduce((sum, base) => sum + base, 0);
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
  if (s.score > maxScoreForTime(s.level, s.correct, s.totalTimeMs) + 1e-9) {
    return 'Pontuação incompatível com o tempo de jogo.';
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

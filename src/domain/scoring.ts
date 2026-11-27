import { QUESTION_TIME_MS, type AnswerRecord, type GameLevel, type Level } from './types';

export const BASE_POINTS: Record<Level, number> = {
  iniciante: 10,
  intermediario: 20,
  avancado: 30,
};

/** Composição do nível "misto" (PRD §5.1). */
export const MIX_COMPOSITION: Record<Level, number> = {
  iniciante: 4,
  intermediario: 3,
  avancado: 3,
};

function clampTimeLeft(timeLeftMs: number): number {
  return Math.min(Math.max(timeLeftMs, 0), QUESTION_TIME_MS);
}

/** Pontos de uma resposta: base + round(base × 0,5 × tempoRestante / 30s); erro = 0. */
export function pointsFor(level: Level, correct: boolean, timeLeftMs: number): number {
  if (!correct) return 0;
  const base = BASE_POINTS[level];
  return base + Math.round(base * 0.5 * (clampTimeLeft(timeLeftMs) / QUESTION_TIME_MS));
}

export function compositionFor(gameLevel: GameLevel): Partial<Record<Level, number>> {
  return gameLevel === 'misto' ? MIX_COMPOSITION : { [gameLevel]: 10 };
}

/** Pontuação máxima de uma partida: Σ(base × 1,5). */
export function maxScore(gameLevel: GameLevel): number {
  return Object.entries(compositionFor(gameLevel)).reduce(
    (sum, [level, count]) => sum + BASE_POINTS[level as Level] * 1.5 * count,
    0,
  );
}

export function elapsedMs(timeLeftMs: number): number {
  return QUESTION_TIME_MS - clampTimeLeft(timeLeftMs);
}

export interface GameSummary {
  score: number;
  correct: number;
  total: number;
  percent: number;
  totalTimeMs: number;
}

export function summarize(answers: readonly AnswerRecord[]): GameSummary {
  const correct = answers.filter((a) => a.correct).length;
  const total = answers.length;
  return {
    score: answers.reduce((sum, a) => sum + a.points, 0),
    correct,
    total,
    percent: total === 0 ? 0 : Math.round((correct / total) * 100),
    totalTimeMs: answers.reduce((sum, a) => sum + elapsedMs(a.timeLeftMs), 0),
  };
}

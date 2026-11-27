export const LEVELS = ['iniciante', 'intermediario', 'avancado'] as const;
export type Level = (typeof LEVELS)[number];

export const GAME_LEVELS = [...LEVELS, 'misto'] as const;
export type GameLevel = (typeof GAME_LEVELS)[number];

export const QUESTIONS_PER_GAME = 10;
export const QUESTION_TIME_MS = 30_000;

export interface Question {
  id: string;
  level: Level;
  topic: string;
  statement: string;
  answer: boolean;
  explanation: string;
  docUrl: string;
}

export interface AnswerRecord {
  questionId: string;
  /** null = tempo esgotado */
  userAnswer: boolean | null;
  correct: boolean;
  timeLeftMs: number;
  points: number;
}

export interface HistoryEntry {
  date: string;
  level: GameLevel;
  score: number;
  correct: number;
  questionIds: string[];
}

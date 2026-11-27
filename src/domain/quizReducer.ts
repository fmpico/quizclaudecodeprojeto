import { elapsedMs, pointsFor } from './scoring';
import type { SubmitResult } from './leaderboard';
import type { AnswerRecord, GameLevel, Question } from './types';

export type QuizStatus = 'idle' | 'playing' | 'feedback' | 'finished';

export interface QuizState {
  status: QuizStatus;
  level: GameLevel | null;
  nickname: string;
  questions: Question[];
  index: number;
  answers: AnswerRecord[];
  score: number;
  totalTimeMs: number;
  /** Resultado do envio ao ranking (evita enviar a mesma partida duas vezes). */
  submitted: SubmitResult | null;
}

/** As perguntas são sorteadas fora do reducer (com RNG) e passadas no START, mantendo-o puro. */
export type QuizAction =
  | { type: 'START'; level: GameLevel; nickname: string; questions: Question[] }
  | { type: 'ANSWER'; value: boolean; timeLeftMs: number }
  | { type: 'TIMEOUT' }
  | { type: 'NEXT' }
  | { type: 'SUBMITTED'; result: SubmitResult }
  | { type: 'RESTART' };

export const initialQuizState: QuizState = {
  status: 'idle',
  level: null,
  nickname: '',
  questions: [],
  index: 0,
  answers: [],
  score: 0,
  totalTimeMs: 0,
  submitted: null,
};

function record(state: QuizState, userAnswer: boolean | null, timeLeftMs: number): QuizState {
  const question = state.questions[state.index];
  if (!question) return state;
  const correct = userAnswer !== null && userAnswer === question.answer;
  const answer: AnswerRecord = {
    questionId: question.id,
    userAnswer,
    correct,
    timeLeftMs,
    points: pointsFor(question.level, correct, timeLeftMs),
  };
  return {
    ...state,
    status: 'feedback',
    answers: [...state.answers, answer],
    score: state.score + answer.points,
    totalTimeMs: state.totalTimeMs + elapsedMs(timeLeftMs),
  };
}

export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  switch (action.type) {
    case 'START':
      if (action.questions.length === 0) return state;
      return {
        ...initialQuizState,
        status: 'playing',
        level: action.level,
        nickname: action.nickname,
        questions: action.questions,
      };
    case 'ANSWER':
      return state.status === 'playing' ? record(state, action.value, action.timeLeftMs) : state;
    case 'TIMEOUT':
      return state.status === 'playing' ? record(state, null, 0) : state;
    case 'NEXT':
      if (state.status !== 'feedback') return state;
      return state.index + 1 >= state.questions.length
        ? { ...state, status: 'finished' }
        : { ...state, status: 'playing', index: state.index + 1 };
    case 'SUBMITTED':
      return state.status === 'finished' && state.submitted === null
        ? { ...state, submitted: action.result }
        : state;
    case 'RESTART':
      return initialQuizState;
  }
}

export function currentQuestion(state: QuizState): Question | undefined {
  return state.status === 'playing' || state.status === 'feedback'
    ? state.questions[state.index]
    : undefined;
}

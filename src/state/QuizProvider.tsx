import { useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { initialQuizState, quizReducer } from '../domain/quizReducer';
import type { Question } from '../domain/types';
import { addHistory } from '../services/storage';
import { QuizContext } from './QuizContext';

export function QuizProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(quizReducer, initialQuizState);
  const value = useMemo(() => ({ state, dispatch }), [state]);

  // Grava a partida no histórico local uma única vez, quando ela termina — seja qual for a tela
  // ou a ação que levou a `finished`. O ref (pela identidade das perguntas sorteadas) evita
  // gravação dupla em re-renderizações e no duplo efeito do StrictMode.
  const recordedGame = useRef<Question[] | null>(null);
  useEffect(() => {
    if (state.status !== 'finished' || !state.level) return;
    if (recordedGame.current === state.questions) return;
    recordedGame.current = state.questions;
    addHistory({
      date: new Date().toISOString(),
      level: state.level,
      score: state.score,
      correct: state.answers.filter((a) => a.correct).length,
      questionIds: state.questions.map((q) => q.id),
    });
  }, [state]);

  return <QuizContext.Provider value={value}>{children}</QuizContext.Provider>;
}

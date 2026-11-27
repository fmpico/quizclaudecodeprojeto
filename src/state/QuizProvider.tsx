import { useMemo, useReducer, type ReactNode } from 'react';
import { initialQuizState, quizReducer } from '../domain/quizReducer';
import { QuizContext } from './QuizContext';

export function QuizProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(quizReducer, initialQuizState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <QuizContext.Provider value={value}>{children}</QuizContext.Provider>;
}

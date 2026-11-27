import { createContext, useCallback, useContext, type Dispatch } from 'react';
import { useNavigate } from 'react-router-dom';
import { questionBank } from '../data/bank';
import { drawQuestions, recentQuestionIds } from '../domain/draw';
import type { QuizAction, QuizState } from '../domain/quizReducer';
import type { GameLevel } from '../domain/types';
import { getHistory } from '../services/storage';

export interface QuizContextValue {
  state: QuizState;
  dispatch: Dispatch<QuizAction>;
}

export const QuizContext = createContext<QuizContextValue | null>(null);

export function useQuiz(): QuizContextValue {
  const value = useContext(QuizContext);
  if (!value) throw new Error('useQuiz precisa estar dentro de <QuizProvider>');
  return value;
}

/** Sorteia as perguntas (evitando as recentes do histórico), inicia a partida e vai para /quiz. */
export function useStartGame() {
  const { dispatch } = useQuiz();
  const navigate = useNavigate();
  return useCallback(
    (level: GameLevel, nickname: string) => {
      const questions = drawQuestions(questionBank, level, {
        recentIds: recentQuestionIds(getHistory(), level),
      });
      dispatch({ type: 'START', level, nickname, questions });
      navigate('/quiz');
    },
    [dispatch, navigate],
  );
}

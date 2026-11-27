import { useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { AnswerButtons } from '../components/AnswerButtons';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { LevelBadge } from '../components/LevelBadge';
import { Timer } from '../components/Timer';
import { muted } from '../components/ui';
import { feedbackTitle } from '../domain/levels';
import { currentQuestion } from '../domain/quizReducer';
import { QUESTION_TIME_MS, type AnswerRecord, type Question } from '../domain/types';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useTimer } from '../hooks/useTimer';
import { addHistory } from '../services/storage';
import { useQuiz } from '../state/QuizContext';

export default function Quiz() {
  const { state, dispatch } = useQuiz();
  const question = currentQuestion(state);

  if (state.status === 'finished') return <Navigate to="/resultado" replace />;
  if (!question || !state.level) return <Navigate to="/" replace />;

  const lastAnswer = state.status === 'feedback' ? state.answers[state.index] : undefined;
  const isLast = state.index + 1 >= state.questions.length;

  const next = () => {
    if (isLast && state.level) {
      addHistory({
        date: new Date().toISOString(),
        level: state.level,
        score: state.score,
        correct: state.answers.filter((a) => a.correct).length,
        questionIds: state.questions.map((q) => q.id),
      });
    }
    dispatch({ type: 'NEXT' });
  };

  return (
    <QuestionView
      key={state.index}
      question={question}
      number={state.index + 1}
      total={state.questions.length}
      score={state.score}
      answer={lastAnswer}
      isLast={isLast}
      onAnswer={(value, timeLeftMs) => dispatch({ type: 'ANSWER', value, timeLeftMs })}
      onTimeout={() => dispatch({ type: 'TIMEOUT' })}
      onNext={next}
    />
  );
}

function QuestionView({
  question,
  number,
  total,
  score,
  answer,
  isLast,
  onAnswer,
  onTimeout,
  onNext,
}: {
  question: Question;
  number: number;
  total: number;
  score: number;
  answer: AnswerRecord | undefined;
  isLast: boolean;
  onAnswer: (value: boolean, timeLeftMs: number) => void;
  onTimeout: () => void;
  onNext: () => void;
}) {
  const playing = answer === undefined;
  const { timeLeftMs, getTimeLeft } = useTimer({
    active: playing,
    durationMs: QUESTION_TIME_MS,
    onExpire: onTimeout,
  });
  const statementRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    statementRef.current?.focus();
  }, []);

  const respond = (value: boolean) => {
    if (playing) onAnswer(value, getTimeLeft());
  };

  useKeyboardShortcuts({
    v: () => respond(true),
    f: () => respond(false),
    ArrowLeft: () => respond(true),
    ArrowRight: () => respond(false),
    Enter: () => {
      if (!playing) onNext();
    },
  });

  return (
    <>
      <title>{`Pergunta ${number} de ${total} — Quiz Claude Code`}</title>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <p className="font-semibold">
          Pergunta {number}/{total}
        </p>
        <LevelBadge level={question.level} />
        <p className={muted}>
          <span className="sr-only">Pontuação: </span>
          <span aria-hidden="true">⭐ </span>
          {score} pts
        </p>
      </div>

      <div className="mt-4">
        <Timer timeLeftMs={timeLeftMs} durationMs={QUESTION_TIME_MS} />
      </div>

      <h2
        ref={statementRef}
        tabIndex={-1}
        className="mt-6 text-2xl leading-snug font-semibold sm:text-3xl"
      >
        {question.statement}
      </h2>

      <AnswerButtons disabled={!playing} onAnswer={respond} />

      <p className="sr-only" aria-live="assertive" aria-atomic="true">
        {answer
          ? `${feedbackTitle(answer)}. A afirmação é ${question.answer ? 'verdadeira' : 'falsa'}.`
          : ''}
      </p>

      {answer && (
        <FeedbackPanel question={question} answer={answer} isLast={isLast} onNext={onNext} />
      )}
    </>
  );
}

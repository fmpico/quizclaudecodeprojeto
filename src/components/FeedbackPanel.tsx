import { useEffect, useRef } from 'react';
import { feedbackTitle } from '../domain/levels';
import type { AnswerRecord, Question } from '../domain/types';
import { btnPrimary, card, link } from './ui';

export function FeedbackPanel({
  question,
  answer,
  isLast,
  onNext,
}: {
  question: Question;
  answer: AnswerRecord;
  isLast: boolean;
  onNext: () => void;
}) {
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    nextRef.current?.focus();
  }, []);

  const icon = answer.userAnswer === null ? '⏰' : answer.correct ? '✅' : '❌';
  const tone = answer.correct
    ? 'border-emerald-600 dark:border-emerald-400'
    : 'border-rose-600 dark:border-rose-400';

  return (
    <section className={`${card} mt-6 border-l-4 ${tone}`} aria-labelledby="feedback-title">
      <h3 id="feedback-title" className="text-xl font-bold">
        <span aria-hidden="true">{icon} </span>
        {feedbackTitle(answer)}
        {answer.points > 0 && (
          <span className="ml-2 text-base font-semibold text-emerald-700 dark:text-emerald-300">
            +{answer.points} pontos
          </span>
        )}
      </h3>
      <p className="mt-2 font-semibold">
        A afirmação é {question.answer ? 'VERDADEIRA' : 'FALSA'}.
      </p>
      <p className="mt-2 leading-relaxed">{question.explanation}</p>
      <p className="mt-3">
        <a href={question.docUrl} target="_blank" rel="noopener noreferrer" className={link}>
          Ver na documentação <span aria-hidden="true">↗</span>
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
      </p>
      <button ref={nextRef} type="button" onClick={onNext} className={`${btnPrimary} mt-5 w-full`}>
        {isLast ? 'Ver resultado' : 'Próxima'}
        <kbd className="hidden text-xs font-normal opacity-80 sm:inline">Enter</kbd>
      </button>
    </section>
  );
}

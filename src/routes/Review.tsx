import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { LevelBadge } from '../components/LevelBadge';
import { PageHeading } from '../components/PageHeading';
import { btnSecondary, card, link, muted } from '../components/ui';
import { answerLabel } from '../domain/levels';
import { useQuiz } from '../state/QuizContext';

export default function Review() {
  const { state } = useQuiz();
  const [onlyMistakes, setOnlyMistakes] = useState(false);

  if (state.status !== 'finished') return <Navigate to="/" replace />;

  const items = state.questions
    .map((question, i) => ({ question, answer: state.answers[i], number: i + 1 }))
    .filter((item) => !onlyMistakes || !item.answer?.correct);

  return (
    <>
      <title>Revisão — Quiz Claude Code</title>
      <div className="pt-4">
        <PageHeading>Revisão</PageHeading>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-pressed={onlyMistakes}
          onClick={() => setOnlyMistakes((v) => !v)}
          className={`${btnSecondary} ${onlyMistakes ? 'ring-2 ring-indigo-600 dark:ring-indigo-300' : ''}`}
        >
          Só os erros
        </button>
        <Link to="/resultado" className={link}>
          Voltar ao resultado
        </Link>
      </div>

      <p className={`mt-4 ${muted}`} aria-live="polite">
        {items.length === 0
          ? 'Nenhum erro nesta partida. 🎉'
          : `Mostrando ${items.length} de ${state.questions.length} perguntas.`}
      </p>

      <ol className="mt-4 space-y-4">
        {items.map(({ question, answer, number }) => (
          <li
            key={question.id}
            className={`${card} border-l-4 ${
              answer?.correct
                ? 'border-emerald-600 dark:border-emerald-400'
                : 'border-rose-600 dark:border-rose-400'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">
                {number}. {answer?.correct ? '✅ Acertou' : '❌ Errou'}
              </span>
              <LevelBadge level={question.level} />
            </div>
            <h2 className="mt-2 text-lg font-semibold">{question.statement}</h2>
            <dl className="mt-3 grid gap-1 sm:grid-cols-2">
              <div>
                <dt className={`text-sm ${muted}`}>Sua resposta</dt>
                <dd className="font-medium">{answerLabel(answer?.userAnswer ?? null)}</dd>
              </div>
              <div>
                <dt className={`text-sm ${muted}`}>Resposta correta</dt>
                <dd className="font-medium">{answerLabel(question.answer)}</dd>
              </div>
            </dl>
            <p className="mt-3 leading-relaxed">{question.explanation}</p>
            <p className="mt-2">
              <a href={question.docUrl} target="_blank" rel="noopener noreferrer" className={link}>
                Ver na documentação <span aria-hidden="true">↗</span>
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}

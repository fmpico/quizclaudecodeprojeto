import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LevelBadge } from '../components/LevelBadge';
import { PageHeading } from '../components/PageHeading';
import { SubmitScore } from '../components/SubmitScore';
import { btnPrimary, btnSecondary, card, muted } from '../components/ui';
import { formatDuration, resultMessage } from '../domain/levels';
import { maxScore, summarize } from '../domain/scoring';
import { useQuiz, useStartGame } from '../state/QuizContext';

export default function Result() {
  const { state, dispatch } = useQuiz();
  const startGame = useStartGame();
  const navigate = useNavigate();

  if (state.status !== 'finished' || !state.level) return <Navigate to="/" replace />;

  const level = state.level;
  const summary = summarize(state.answers);

  const changeLevel = () => {
    dispatch({ type: 'RESTART' });
    navigate('/');
  };

  return (
    <>
      <title>Resultado — Quiz Claude Code</title>
      <div className="flex items-center gap-3 pt-4">
        <LevelBadge level={level} />
        <span className={muted}>{state.nickname}</span>
      </div>
      <div className="mt-3">
        <PageHeading>{resultMessage(summary.percent)}</PageHeading>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3">
        <Stat label="Pontuação" value={`${summary.score}`} detail={`de ${maxScore(level)}`} />
        <Stat label="Acertos" value={`${summary.correct}/${summary.total}`} />
        <Stat label="Aproveitamento" value={`${summary.percent}%`} />
        <Stat label="Tempo total" value={formatDuration(summary.totalTimeMs)} />
      </dl>

      <SubmitScore
        submission={{
          nickname: state.nickname,
          level,
          score: summary.score,
          correct: summary.correct,
          totalTimeMs: summary.totalTimeMs,
        }}
        submitted={state.submitted}
        onSubmitted={(result) => dispatch({ type: 'SUBMITTED', result })}
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link to="/revisao" className={btnPrimary}>
          Ver revisão
        </Link>
        <button
          type="button"
          onClick={() => startGame(level, state.nickname)}
          className={btnSecondary}
        >
          Jogar novamente
        </button>
        <button type="button" onClick={changeLevel} className={btnSecondary}>
          Trocar nível
        </button>
      </div>
    </>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className={card}>
      <dt className={`text-sm ${muted}`}>{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums">
        {value}
        {detail && <span className={`ml-1 text-sm font-normal ${muted}`}>{detail}</span>}
      </dd>
    </div>
  );
}

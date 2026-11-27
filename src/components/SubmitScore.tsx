import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ScoreSubmission, SubmitResult } from '../domain/leaderboard';
import { LEVEL_INFO } from '../domain/levels';
import { errorMessage } from '../services/leaderboard';
import { useLeaderboard } from '../state/LeaderboardContext';
import { btnPrimary, card, link, muted } from './ui';

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'error'; message: string };

export function SubmitScore({
  submission,
  submitted,
  onSubmitted,
}: {
  submission: ScoreSubmission;
  submitted: SubmitResult | null;
  onSubmitted: (result: SubmitResult) => void;
}) {
  const service = useLeaderboard();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const rankingHref = `/ranking?nivel=${submission.level}`;

  const send = async () => {
    setStatus({ kind: 'sending' });
    try {
      onSubmitted(await service.submit(submission));
      setStatus({ kind: 'idle' });
    } catch (error) {
      setStatus({ kind: 'error', message: errorMessage(error) });
    }
  };

  return (
    <section className={`${card} mt-6`} aria-labelledby="submit-title">
      <h2 id="submit-title" className="text-lg font-bold">
        Ranking {LEVEL_INFO[submission.level].label}
      </h2>
      <div aria-live="polite">
        {submitted ? (
          <p className="mt-2">
            <span aria-hidden="true">🏆 </span>
            Você ficou em <strong>#{submitted.rank}</strong>
            {service.kind === 'local' && ' (ranking local deste navegador)'}.{' '}
            <Link to={rankingHref} className={link}>
              Ver ranking
            </Link>
          </p>
        ) : (
          <>
            <p className={`mt-2 text-sm ${muted}`}>
              Seu apelido <strong>{submission.nickname}</strong> vai aparecer publicamente.
            </p>
            {status.kind === 'error' && (
              <p className="mt-2 font-medium text-rose-700 dark:text-rose-300" role="alert">
                {status.message}
              </p>
            )}
          </>
        )}
      </div>
      {!submitted && (
        <button
          type="button"
          onClick={send}
          disabled={status.kind === 'sending'}
          className={`${btnPrimary} mt-4 w-full`}
        >
          {status.kind === 'sending'
            ? 'Enviando…'
            : status.kind === 'error'
              ? 'Tentar novamente'
              : 'Enviar ao ranking'}
        </button>
      )}
    </section>
  );
}

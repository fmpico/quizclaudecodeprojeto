import { useId, useState, type FormEvent } from 'react';
import { PageHeading } from '../components/PageHeading';
import { btnSecondary, muted } from '../components/ui';
import { LEVEL_INFO } from '../domain/levels';
import { NICKNAME_MAX, validateNickname } from '../domain/nickname';
import { GAME_LEVELS, type GameLevel } from '../domain/types';
import { getNickname, saveNickname } from '../services/storage';
import { useStartGame } from '../state/QuizContext';

export default function Home() {
  const [nickname, setNickname] = useState(getNickname);
  const [error, setError] = useState<string | null>(null);
  const startGame = useStartGame();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  const validate = () => {
    const result = validateNickname(nickname);
    setError(result.ok ? null : result.error);
    return result;
  };

  const start = (level: GameLevel) => {
    const result = validate();
    if (!result.ok) {
      document.getElementById(inputId)?.focus();
      return;
    }
    saveNickname(result.value);
    startGame(level, result.value);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (validate().ok) document.querySelector<HTMLButtonElement>('[data-level]')?.focus();
  };

  return (
    <>
      <title>Quiz Claude Code — Verdadeiro ou Falso</title>
      <div className="pt-4">
        <PageHeading focus={false}>Verdadeiro ou Falso: Claude Code</PageHeading>
        <p className={`mt-3 text-lg ${muted}`}>
          10 afirmações, 30 segundos para cada. Depois de responder, você vê a explicação e o link
          para a documentação oficial.
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-8">
        <label htmlFor={inputId} className="block font-semibold">
          Seu apelido
        </label>
        <input
          id={inputId}
          type="text"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={NICKNAME_MAX}
          autoComplete="nickname"
          aria-invalid={error !== null}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          className="mt-2 block min-h-12 w-full rounded-xl border border-slate-400 bg-white px-4 text-lg dark:border-slate-500 dark:bg-slate-900"
        />
        <p id={hintId} className={`mt-2 text-sm ${muted}`}>
          De 3 a 20 caracteres. Se você enviar sua pontuação, o apelido aparece publicamente no
          ranking.
        </p>
        {error && (
          <p
            id={errorId}
            role="alert"
            className="mt-2 font-medium text-rose-700 dark:text-rose-300"
          >
            {error}
          </p>
        )}
      </form>

      <h2 className="mt-8 text-xl font-bold">Escolha o nível</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {GAME_LEVELS.map((level) => (
          <li key={level}>
            <button
              type="button"
              data-level={level}
              onClick={() => start(level)}
              className={`${btnSecondary} h-full w-full flex-col items-start text-left`}
            >
              <span className="text-lg">{LEVEL_INFO[level].label}</span>
              <span className={`text-sm font-normal ${muted}`}>
                {LEVEL_INFO[level].description}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

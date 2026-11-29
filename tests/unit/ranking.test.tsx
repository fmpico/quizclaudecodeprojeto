import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { questionBank } from '../../src/data/bank';
import { AppRoutes } from '../../src/routes/AppRoutes';
import {
  LeaderboardError,
  LocalLeaderboard,
  type LeaderboardService,
} from '../../src/services/leaderboard';
import { LeaderboardContext } from '../../src/state/LeaderboardContext';
import { QuizProvider } from '../../src/state/QuizProvider';

type User = ReturnType<typeof userEvent.setup>;

function renderApp(service: LeaderboardService, path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LeaderboardContext.Provider value={service}>
        <QuizProvider>
          <AppRoutes />
        </QuizProvider>
      </LeaderboardContext.Provider>
    </MemoryRouter>,
  );
}

function currentAnswer(): boolean {
  const statement = screen.getByRole('heading', { level: 2 }).textContent;
  const question = questionBank.find((q) => q.statement === statement);
  if (!question) throw new Error(`Pergunta não encontrada: ${statement}`);
  return question.answer;
}

/** Joga uma partida acertando tudo, levando 2s por pergunta. */
async function playGame(user: User, nickname = 'Ana') {
  await user.type(screen.getByLabelText('Seu apelido'), nickname);
  await user.click(screen.getByRole('button', { name: /Avançado/ }));
  for (let i = 0; i < 10; i++) {
    act(() => vi.advanceTimersByTime(2_000));
    await user.keyboard(currentAnswer() ? 'v' : 'f');
    await user.keyboard('{Enter}');
  }
}

describe('ranking', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });

  it('envia a pontuação, mostra a posição e destaca o jogador no ranking', async () => {
    const user = setup();
    const service = new LocalLeaderboard();
    await service.submit({
      nickname: 'Bia',
      level: 'avancado',
      score: 450,
      correct: 10,
      totalTimeMs: 5_000,
    });
    renderApp(service);
    await playGame(user);

    await user.click(screen.getByRole('button', { name: 'Enviar ao ranking' }));
    expect(await screen.findByText('#2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar ao ranking' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Ver ranking' }));
    expect(await screen.findByRole('tab', { name: 'Avançado' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('Bia')).toBeInTheDocument();
    expect(rows[1]).toHaveAttribute('aria-current', 'true');
    expect(within(rows[1]!).getByText('(você)')).toBeInTheDocument();
  });

  it('não reenvia a mesma partida ao voltar da revisão', async () => {
    const user = setup();
    const service = new LocalLeaderboard();
    const submit = vi.spyOn(service, 'submit');
    renderApp(service);
    await playGame(user);
    await user.click(screen.getByRole('button', { name: 'Enviar ao ranking' }));
    await screen.findByText('#1');
    await user.click(screen.getByRole('link', { name: 'Ver revisão' }));
    await user.click(await screen.findByRole('link', { name: 'Voltar ao resultado' }));
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar ao ranking' })).not.toBeInTheDocument();
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('com o ranking fora do ar mostra erro e permite tentar de novo', async () => {
    const user = setup();
    const local = new LocalLeaderboard();
    let down = true;
    const flaky: LeaderboardService = {
      kind: 'supabase',
      submit: (s) =>
        down
          ? Promise.reject(new LeaderboardError('unavailable', 'Ranking fora do ar.'))
          : local.submit(s),
      top: (l) => local.top(l),
    };
    renderApp(flaky);
    await playGame(user);

    await user.click(screen.getByRole('button', { name: 'Enviar ao ranking' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ranking fora do ar.');
    down = false;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('#1')).toBeInTheDocument();
  });

  it('a tela de ranking mostra erro amigável e se recupera', async () => {
    const user = setup();
    let down = true;
    const service: LeaderboardService = {
      kind: 'supabase',
      submit: () => Promise.reject(new Error('não usado')),
      top: () => (down ? Promise.reject(new Error('Failed to fetch')) : Promise.resolve([])),
    };
    renderApp(service, '/ranking?nivel=misto');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conectar');
    down = false;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText(/Ninguém enviou pontuação/)).toBeInTheDocument();
  });

  it('abas do ranking funcionam com as setas', async () => {
    const user = setup();
    renderApp(new LocalLeaderboard(), '/ranking');
    const first = await screen.findByRole('tab', { name: 'Iniciante' });
    expect(first).toHaveAttribute('aria-selected', 'true');
    first.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Intermediário' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Intermediário' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Misto' })).toHaveAttribute('aria-selected', 'true');
  });
});

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { questionBank } from '../../src/data/bank';
import { AppRoutes } from '../../src/routes/AppRoutes';
import { getHistory } from '../../src/services/storage';
import { QuizProvider } from '../../src/state/QuizProvider';

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <QuizProvider>
        <AppRoutes />
      </QuizProvider>
    </MemoryRouter>,
  );
}

/** Lê a afirmação exibida e devolve a resposta correta segundo o banco. */
function currentAnswer(): boolean {
  const statement = screen.getByRole('heading', { level: 2 }).textContent;
  const question = questionBank.find((q) => q.statement === statement);
  if (!question) throw new Error(`Pergunta não encontrada: ${statement}`);
  return question.answer;
}

async function startGame(user: ReturnType<typeof userEvent.setup>, level = /Avançado/) {
  await user.type(screen.getByLabelText('Seu apelido'), 'Ana');
  await user.click(screen.getByRole('button', { name: level }));
}

describe('fluxo do quiz', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });

  it('exige um apelido válido', async () => {
    const user = setup();
    renderApp();
    await user.click(screen.getByRole('button', { name: /Iniciante/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('entre 3 e 20 caracteres');
    expect(screen.getByLabelText('Seu apelido')).toHaveFocus();
  });

  it('joga uma partida inteira só com o teclado e mostra o resultado', async () => {
    const user = setup();
    renderApp();
    await startGame(user);

    for (let i = 1; i <= 10; i++) {
      expect(screen.getByText(`Pergunta ${i}/10`)).toBeInTheDocument();
      await user.keyboard(currentAnswer() ? 'v' : 'f');
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Você acertou!');
      expect(screen.getByRole('link', { name: /Ver na documentação/ })).toHaveAttribute(
        'href',
        expect.stringMatching(/^https:\/\/code\.claude\.com\//),
      );
      await user.keyboard('{Enter}');
    }

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Expert em Claude Code!');
    expect(screen.getByText('10/10')).toBeInTheDocument();
    expect(getHistory()).toHaveLength(1);
    expect(getHistory()[0]).toMatchObject({ level: 'avancado', correct: 10 });
  });

  it('resposta errada vale 0 e setas também respondem', async () => {
    const user = setup();
    renderApp();
    await startGame(user, /Iniciante/);
    await user.keyboard(currentAnswer() ? '{ArrowRight}' : '{ArrowLeft}');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Você errou');
    expect(screen.getByText('0 pts')).toBeInTheDocument();
  });

  it('esgota o tempo após 30 segundos e para o timer no feedback', async () => {
    const user = setup();
    renderApp();
    await startGame(user);
    act(() => vi.advanceTimersByTime(30_100));
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Tempo esgotado');
    expect(screen.getByRole('button', { name: 'Verdadeiro' })).toBeDisabled();
    // Responder depois do tempo esgotado não muda nada.
    await user.keyboard('v');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Tempo esgotado');
  });

  it('resposta dada depois do prazo conta como tempo esgotado, mesmo antes do tick do timer', async () => {
    const user = setup();
    renderApp();
    await startGame(user);
    const answer = currentAnswer();
    // Simula o intervalo atrasado (aba oculta): o relógio passa do prazo sem nenhum tick rodar.
    vi.setSystemTime(Date.now() + 31_000);
    fireEvent.keyDown(window, { key: answer ? 'v' : 'f' });
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Tempo esgotado');
    expect(screen.getByText('0 pts')).toBeInTheDocument();
  });

  it('a revisão filtra só os erros', async () => {
    const user = setup();
    renderApp();
    await startGame(user, /Misto/);
    for (let i = 1; i <= 10; i++) {
      const correct = currentAnswer();
      // erra só a primeira pergunta
      await user.keyboard((i === 1 ? !correct : correct) ? 'v' : 'f');
      await user.keyboard('{Enter}');
    }
    await user.click(screen.getByRole('link', { name: 'Ver revisão' }));
    expect(await screen.findByText('Mostrando 10 de 10 perguntas.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Só os erros' }));
    expect(screen.getByText('Mostrando 1 de 10 perguntas.')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('redireciona para a home sem partida em andamento', () => {
    render(
      <MemoryRouter initialEntries={['/resultado']}>
        <QuizProvider>
          <AppRoutes />
        </QuizProvider>
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Seu apelido')).toBeInTheDocument();
  });
});

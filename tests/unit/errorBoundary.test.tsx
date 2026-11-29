import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';
import { Layout } from '../../src/components/Layout';

function Broken(): never {
  throw new Error('chunk falhou');
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    // React registra o erro capturado no console; silencia para não poluir a saída.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('mostra uma mensagem amigável em vez da tela branca', () => {
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Algo deu errado');
    expect(screen.getByRole('button', { name: 'Recarregar página' })).toBeInTheDocument();
    expect(screen.queryByText('chunk falhou')).not.toBeInTheDocument();
  });

  it('mantém o cabeçalho e limpa o erro ao navegar para outra página', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/revisao']}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="revisao" element={<Broken />} />
            <Route path="ranking" element={<p>Página do ranking</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Algo deu errado');
    await user.click(screen.getByRole('link', { name: /Ranking/ }));
    expect(screen.getByText('Página do ranking')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

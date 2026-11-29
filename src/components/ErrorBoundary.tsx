import { Component, type ErrorInfo, type ReactNode } from 'react';
import { btnPrimary, btnSecondary, card } from './ui';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Evita a tela branca quando uma página quebra — em especial quando o chunk de uma rota lazy
 * (Revisão, Ranking) não carrega, o que acontece se um deploy novo removeu os arquivos antigos.
 * Fica dentro do Layout para o cabeçalho continuar visível; o Layout o remonta (key) a cada
 * troca de rota, então navegar para outra página já limpa o erro.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro ao exibir a página:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className={`${card} mt-6`} role="alert">
        <h1 className="text-xl font-bold">Algo deu errado</h1>
        <p className="mt-2">
          Não foi possível exibir esta página. Se o site foi atualizado agora há pouco, recarregar
          resolve.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button type="button" className={btnPrimary} onClick={() => window.location.reload()}>
            Recarregar página
          </button>
          <a href="/" className={btnSecondary}>
            Voltar ao início
          </a>
        </div>
      </div>
    );
  }
}

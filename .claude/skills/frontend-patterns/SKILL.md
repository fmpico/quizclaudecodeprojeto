---
name: frontend-patterns
description: >
  Padrões de front-end do Quiz Claude Code (React 19 + Vite + TypeScript strict + Tailwind 4 +
  React Router 7, estado em useReducer). Use ao criar ou alterar componentes, telas, hooks,
  estado do quiz, chamadas ao ranking, estilos, acessibilidade ou testes de componentes em src/.
metadata:
  origin: ECC (adaptado à stack deste projeto)
---

# Padrões de front-end — Quiz Claude Code

Adaptação da skill genérica "frontend-patterns" para este projeto. As regras de negócio estão
em `prd.md` e os fatos de arquitetura em `CLAUDE.md`; aqui ficam **os padrões de código** a seguir
e os que **não** usar. Antes de criar algo novo, procure o equivalente que já existe nos arquivos
citados e siga-o.

## Stack (não troque sem pedido explícito)

React 19 · Vite · TypeScript strict (`noUncheckedIndexedAccess`) · Tailwind 4 (dark mode por classe)
· React Router 7 · Zod 4 · Supabase (import dinâmico) · Vitest + React Testing Library · Playwright.

**Não usar:** Next.js/SSR, Redux/Zustand, React Query/SWR, Framer Motion ou outra lib de animação,
CSS-in-JS, libs de UI (MUI, shadcn etc.), virtualização. O orçamento é < 200 KB gzip no bundle
inicial (hoje ~100 KB) — toda dependência nova precisa se justificar.

## 1. Onde cada coisa mora

| Camada                                                           | Pasta             | Regra                                                                                                                                                    |
| ---------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras (pontuação, sorteio, validação, máquina de estados) | `src/domain/`     | Sem React, sem `localStorage`, sem `Date.now()`/`Math.random()` implícitos — receba por parâmetro (ex.: `rng` em `drawQuestions`). Teste primeiro (TDD). |
| Efeitos externos (localStorage, Supabase)                        | `src/services/`   | Atrás de uma interface (`LeaderboardService`) e tolerantes a falha.                                                                                      |
| Estado compartilhado                                             | `src/state/`      | Context + `useReducer`; nada de estado global fora disso.                                                                                                |
| Hooks reutilizáveis                                              | `src/hooks/`      | Um comportamento por hook (`useTimer`, `useKeyboardShortcuts`, `useTheme`).                                                                              |
| Telas                                                            | `src/routes/`     | Leem o contexto, chamam o domínio, compõem componentes.                                                                                                  |
| Componentes visuais                                              | `src/components/` | Recebem dados e callbacks por props; não acessam serviços direto (exceção: `SubmitScore`, via `useLeaderboard`).                                         |

Se uma regra de negócio aparecer dentro de um componente, mova-a para `src/domain/` e teste lá.

## 2. Componentes

- **Função + props tipadas inline ou interface local.** Composição por `children`, como
  `PageHeading` e `Layout`. Não crie compound components/render props para um único uso.
- **Estilos:** classes Tailwind; reutilize os tokens de `src/components/ui.ts` (`btnPrimary`,
  `btnSecondary`, `card`, `muted`, `link`) em vez de repetir cadeias de classes. Todo estilo de cor
  tem par `dark:`. Alvos de toque ≥ 48px (`min-h-12`).
- **Título da página:** React 19 eleva `<title>` renderizado no componente — use isso (ver
  `Result.tsx`), não manipule `document.title`.
- **Texto da UI em PT-BR.** Mensagens de erro amigáveis, nunca `error.message` técnico na tela.
- **Remontar para reiniciar:** use `key` para zerar estado local (ex.: `QuestionView key={index}`
  reinicia o timer; `ErrorBoundary key={pathname}` limpa o erro ao navegar) em vez de efeitos
  que "resetam" estado.

## 3. Estado

O quiz é uma máquina de estados pura em `src/domain/quizReducer.ts`
(`idle → playing → feedback → … → finished`), exposta por `QuizProvider`/`useQuiz()`.

- Nova transição = nova `QuizAction` + caso no reducer + teste em `tests/unit/quizReducer.test.ts`.
  Ações inválidas para o status atual devolvem o **mesmo** `state` (guardas como em `ANSWER`).
- O reducer não sorteia nem lê o relógio: valores não determinísticos entram no payload
  (`START` recebe `questions`; `ANSWER` recebe `timeLeftMs`).
- Efeitos derivados de transições (ex.: gravar histórico ao chegar em `finished`) ficam em
  `useEffect` no Provider, protegidos por `useRef` contra execução dupla (StrictMode).
- Estado só de uma tela (input, aba, status de envio) fica em `useState` local.
- Use união discriminada para estados de UI assíncrona, como em `SubmitScore`:
  `{ kind: 'idle' } | { kind: 'sending' } | { kind: 'error'; message: string }`.

## 4. Hooks

Padrão "latest ref" para callbacks que mudam a cada render sem reiniciar efeitos
(`useTimer`, `useKeyboardShortcuts`):

```ts
const handlerRef = useRef(handler);
useEffect(() => {
  handlerRef.current = handler;
});
useEffect(() => {
  const id = setInterval(() => handlerRef.current(), 100);
  return () => clearInterval(id);
}, []); // não depende do handler
```

- Tempo é sempre por **prazo** (`deadline - Date.now()`), nunca contando ticks; o timer não pausa
  com a aba oculta. Ao registrar uma resposta, leia o tempo exato (`getTimeLeft()`), e trate
  `≤ 0` como tempo esgotado.
- Atalhos globais passam por `useKeyboardShortcuts` (ignora inputs, modificadores e `repeat`).

## 5. Dados assíncronos (ranking)

Não há biblioteca de fetching: há uma chamada por tela. Siga `Leaderboard.tsx`:

```ts
useEffect(() => {
  let cancelled = false;
  service.top(level, 10).then(
    (entries) => !cancelled && setResult({ key: requestKey, entries }),
    (error: unknown) => !cancelled && setResult({ key: requestKey, error: errorMessage(error) }),
  );
  return () => {
    cancelled = true;
  };
}, [service, level, requestKey]);
```

- Flag `cancelled` contra resposta fora de ordem; `requestKey` (incluindo um contador de
  tentativas) para "Tentar novamente".
- Sempre os três estados: carregando (`aria-busy`), erro com retry (`role="alert"`), vazio.
- Pegue o serviço com `useLeaderboard()`; erros chegam como `LeaderboardError` e viram texto com
  `errorMessage()`. O quiz **nunca** depende do ranking para funcionar.
- Regras de validação ficam no domínio e espelham o SQL (`validateSubmission` ↔ `submit_score`).

## 6. Desempenho

- Rotas fora do caminho principal (Revisão, Ranking) são `lazy()` com `Suspense`; o Supabase é
  `import()` dinâmico. Home → Quiz → Resultado ficam no bundle inicial.
- **Não** adicione `React.memo`/`useMemo`/`useCallback` por padrão: as listas têm ≤ 10 itens.
  Use só quando um valor entra em dependências de efeito ou contexto (ex.: `useMemo` do valor do
  `QuizProvider`, `useCallback` em `useStartGame`).
- Animações só com `transition-*` do Tailwind; `index.css` já zera durações com
  `prefers-reduced-motion`.

## 7. Formulários

Controlados com `useState`, validação pelo domínio (`validateNickname`), sem lib de formulário:

- `noValidate` no `<form>`, erro em `<p role="alert">` ligado por `aria-describedby`,
  `aria-invalid` no input e foco devolvido ao campo inválido (ver `Home.tsx`).
- Salve o valor **normalizado** que o validador devolve (`result.value`), não o bruto.

## 8. Erros

`Layout` envolve as rotas em `ErrorBoundary` (`src/components/ErrorBoundary.tsx`), com mensagem
em PT-BR, "Recarregar página" e "Voltar ao início". Não espalhe boundaries por componente; trate
erros esperados (rede, `localStorage`) no próprio serviço com `try/catch` e fallback.

## 9. Acessibilidade (WCAG 2.1 AA — critério de aceite)

- Foco programático em troca de tela: `PageHeading` (h1 com `tabIndex={-1}`), enunciado da
  pergunta, botão "Próxima" no feedback.
- `aria-live`: feedback da resposta (`assertive`), timer (`polite`, a cada 10 s e nos últimos 5 s),
  resultado do envio ao ranking.
- Abas seguem o padrão ARIA de `Leaderboard.tsx` (`role="tablist"`, setas/Home/End, `tabIndex`
  móvel). Atalhos declarados com `aria-keyshortcuts`.
- Emojis decorativos com `aria-hidden="true"`; texto equivalente em `sr-only` quando necessário.
- Foco sempre visível (estilo global `:focus-visible` em `index.css` — não remova `outline`).

## 10. Testes

- Domínio: testes unitários puros, com `rng` determinístico quando houver sorteio.
- Componentes/telas: React Testing Library por papel e nome acessível (`getByRole`), nunca por
  classe CSS. Use `MemoryRouter` + `QuizProvider`; injete o ranking com
  `<LeaderboardContext.Provider value={new LocalLeaderboard()}>` ou um falso.
- Tempo: `vi.useFakeTimers({ shouldAdvanceTime: true })` e
  `userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })`; para simular relógio
  adiantado sem rodar ticks, `vi.setSystemTime` + `fireEvent`.
- Regras duplicadas fora do TypeScript (SQL, CSP do `vercel.json`) têm teste de sincronia em
  `tests/unit/sqlSync.test.ts` — atualize-o junto.
- Antes de concluir: `npm run test`, `npm run lint` e `npm run build` precisam passar.

# PRD — Quiz Claude Code (Verdadeiro ou Falso)

> Documento de requisitos de produto para ser consumido pelo Claude Code na construção do projeto.
> Versão 1.0 · 2026-11-27 · Status: aprovado para MVP

---

## 1. Visão geral

**Produto:** aplicação web de quiz no formato **Verdadeiro ou Falso** sobre o **Claude Code** (ferramenta de programação agêntica da Anthropic).

**Problema:** profissionais de negócio e desenvolvedores querem aprender Claude Code, mas a documentação é extensa e não há uma forma rápida e divertida de testar e consolidar o conhecimento.

**Solução:** um quiz curto (10 perguntas, ~5 min), com níveis de dificuldade escolhidos pelo usuário, que **ensina enquanto avalia**: cada resposta mostra uma explicação e um link para a documentação oficial. Um ranking global gera engajamento e rejogabilidade.

**Objetivo principal:** educacional / aprendizado.

---

## 2. Objetivos e métricas de sucesso

| Objetivo | Métrica | Meta MVP |
|---|---|---|
| Ensinar conceitos de Claude Code | % de usuários que clicam em "Ver na documentação" ao menos 1 vez | ≥ 20% |
| Engajamento | Partidas por usuário (mesmo navegador) | ≥ 2 |
| Conclusão | % de partidas iniciadas que chegam à tela de resultado | ≥ 70% |
| Ranking | % de partidas concluídas enviadas ao ranking | ≥ 40% |
| Qualidade | Lighthouse (Performance, Acessibilidade) | ≥ 90 |

---

## 3. Público-alvo e personas

1. **Gestor / profissional de negócio (Iniciante)** — quer entender o que é o Claude Code, para que serve, custos/planos, onde roda, riscos e benefícios. Não programa.
2. **Desenvolvedor iniciando no Claude Code (Intermediário)** — já usou o CLI, quer dominar comandos, `CLAUDE.md`, modos de permissão, plan mode, MCP.
3. **Desenvolvedor avançado / power user (Avançado)** — hooks, subagents, skills, settings, headless mode (`claude -p`), CI/CD, Agent SDK.

---

## 4. Escopo

### 4.1 Dentro do MVP
- Tela inicial com apelido (sem login) e seleção de nível: **Iniciante**, **Intermediário**, **Avançado**, **Misto**.
- Partida de **10 perguntas** sorteadas do banco (sem repetição dentro da partida).
- **Timer de 30s** por pergunta; tempo esgotado = erro.
- **Feedback imediato** após cada resposta: certo/errado, explicação e link para a doc oficial.
- **Sistema de pontuação** com base por nível + bônus de tempo.
- **Tela de revisão final** com todas as perguntas, resposta do usuário, resposta correta e explicação.
- **Ranking global** (Supabase), filtrável por nível; top 10 + posição do jogador.
- **Histórico local** de partidas no `localStorage`.
- Interface **PT-BR**, **tema claro/escuro** (segue o sistema + toggle), **mobile-first**, acessível (WCAG 2.1 AA).
- Deploy na **Vercel**.

### 4.2 Fora do MVP (backlog)
- Login/contas de usuário.
- Compartilhamento de resultado em redes sociais.
- Internacionalização (EN).
- Painel administrativo para gerenciar perguntas.
- Modo "estudo" sem timer.
- Badges/conquistas.

---

## 5. Regras de negócio

### 5.1 Níveis
| Nível | Foco do conteúdo | Pontos base por acerto |
|---|---|---|
| Iniciante | Negócio: o que é, onde roda, para quem, planos, segurança em alto nível | 10 |
| Intermediário | Uso diário: comandos `/`, `CLAUDE.md`, permissões, plan mode, MCP, IDEs | 20 |
| Avançado | Hooks, subagents, skills, settings, `claude -p`, GitHub Actions, Agent SDK | 30 |
| Misto | Sorteio balanceado: 4 iniciante, 3 intermediário, 3 avançado | base da pergunta |

### 5.2 Pontuação
- **Acerto:** `pontos = base + round(base × 0,5 × (tempoRestante / 30))`
  - Ex.: pergunta avançada respondida com 20s restantes → `30 + round(30 × 0,5 × 20/30) = 30 + 10 = 40`.
- **Erro ou tempo esgotado:** 0 pontos (sem penalidade negativa).
- **Pontuação máxima por partida:** `Σ (base × 1,5)` das 10 perguntas (ex.: Avançado = 450).
- Também exibir: nº de acertos (x/10), % de acerto e tempo total.

### 5.3 Timer
- 30 segundos por pergunta, visível como barra + número.
- Pausa enquanto o feedback/explicação está aberto (o usuário avança com "Próxima").
- Ao esgotar: registra como "tempo esgotado" e mostra o feedback.
- Ao sair da aba (`visibilitychange`), o timer **continua** (evita trapaça de pausar).

### 5.4 Sorteio
- Embaralhar com Fisher-Yates.
- Balancear Verdadeiro/Falso: entre 4 e 6 respostas "Verdadeiro" por partida.
- Evitar repetir perguntas das últimas 2 partidas do mesmo nível quando o banco permitir (usar histórico local).

### 5.5 Apelido e ranking
- Apelido obrigatório: 3–20 caracteres, `[A-Za-z0-9 _-]` e acentos; trim; filtro simples de palavrões (lista local).
- Apelido salvo no `localStorage` e pré-preenchido na próxima visita.
- Ao fim da partida, o usuário escolhe **"Enviar ao ranking"** (opt-in).
- Ranking separado por nível (abas: Iniciante, Intermediário, Avançado, Misto).
- Ordenação: maior pontuação → menor tempo total → data mais antiga.

---

## 6. Jornada do usuário e telas

```
[Home] → [Seleção de nível] → [Pergunta ×10 ⇄ Feedback] → [Resultado] → [Revisão] 
                                                              ↓
                                                         [Ranking]
```

1. **Home** — título, descrição curta, campo de apelido, botões dos 4 níveis (com descrição de cada um), link "Ranking".
2. **Pergunta** — progresso (3/10), nível da pergunta (badge), pontuação atual, timer, enunciado (afirmação), botões grandes **Verdadeiro** / **Falso** (atalhos de teclado `V`/`F` ou `←`/`→`).
3. **Feedback** — ✅/❌, "A afirmação é VERDADEIRA/FALSA", explicação (2–4 frases), link "Ver na documentação ↗", pontos ganhos, botão "Próxima" (`Enter`).
4. **Resultado** — pontuação, acertos, % , tempo, mensagem por faixa (ex.: ≥80% "Expert em Claude Code!"), botões: "Enviar ao ranking", "Ver revisão", "Jogar novamente", "Trocar nível".
5. **Revisão** — lista das 10 perguntas com resposta do usuário vs correta, explicação e link; filtro "Só os erros".
6. **Ranking** — abas por nível, top 10, destaque da posição do jogador atual.

---

## 7. Conteúdo: banco de perguntas

### 7.1 Requisitos
- **~60 perguntas** no MVP: **20 por nível**.
- Cada pergunta é uma **afirmação** objetiva, sem ambiguidade, sem "pegadinha" de redação.
- Toda pergunta tem **explicação** e **link para a documentação oficial** do Claude Code (domínio oficial da Anthropic). **Todos os fatos e links devem ser verificados na documentação oficial vigente antes de publicar.**
- Balanceamento: ~50% verdadeiras / ~50% falsas por nível.
- Campo `tema` para análise e futuros filtros.

### 7.2 Temas por nível
- **Iniciante:** o que é o Claude Code; onde roda (terminal, IDEs, desktop, web); quem pode usar; planos/assinatura vs API; privacidade e controle humano; casos de uso de negócio; diferença entre Claude (chat) e Claude Code.
- **Intermediário:** instalação; `CLAUDE.md` e `/init`; comandos `/` (`/help`, `/clear`, `/compact`, `/model`…); modos de permissão; plan mode; referência a arquivos com `@`; MCP; integração com IDEs; git.
- **Avançado:** hooks (`PreToolUse`, `PostToolUse`, códigos de saída); subagents (`.claude/agents/`); skills; hierarquia de `settings.json`; modo headless (`claude -p`) e saída JSON; GitHub Actions; Claude Agent SDK; worktrees e sessões paralelas.

### 7.3 Exemplos (seed inicial — validar na doc)
| Nível | Afirmação | Resposta |
|---|---|---|
| Iniciante | O Claude Code é uma ferramenta de programação agêntica da Anthropic que pode ler código, editar arquivos e executar comandos. | V |
| Iniciante | O Claude Code só funciona dentro do VS Code. | F (também roda no terminal, app desktop, web e outras IDEs) |
| Iniciante | O Claude Code pode pedir aprovação do usuário antes de executar ações como editar arquivos ou rodar comandos. | V |
| Iniciante | Para usar o Claude Code é obrigatório saber programar em Python. | F |
| Intermediário | O arquivo `CLAUDE.md` fornece instruções e contexto do projeto que o Claude Code carrega no início das sessões. | V |
| Intermediário | O comando `/init` gera um `CLAUDE.md` inicial a partir da análise do projeto. | V |
| Intermediário | O comando `/compact` apaga todos os arquivos temporários do projeto. | F (resume a conversa para liberar contexto) |
| Intermediário | No plan mode, o Claude Code planeja a abordagem sem editar arquivos até o plano ser aprovado. | V |
| Avançado | Um hook `PreToolUse` pode bloquear a execução de uma ferramenta. | V |
| Avançado | Subagents personalizados são definidos em arquivos Markdown no diretório `.claude/agents/`. | V |
| Avançado | `claude -p "<prompt>"` executa o Claude Code em modo não interativo, útil para scripts e CI. | V |
| Avançado | Hooks só podem ser configurados por variáveis de ambiente, não em arquivos de settings. | F (configurados em `settings.json`) |

---

## 8. Requisitos não funcionais

- **Performance:** bundle inicial < 200 KB gzip; LCP < 2,5s em 4G.
- **Acessibilidade:** navegação 100% por teclado, foco visível, `aria-live` para feedback e timer (anunciar a cada 10s e nos últimos 5s), contraste AA, respeitar `prefers-reduced-motion`.
- **Responsivo:** 360px até desktop; botões V/F com área de toque ≥ 48px.
- **Privacidade:** nenhum dado pessoal além do apelido; sem cookies de rastreamento; aviso curto de que o apelido aparece publicamente no ranking.
- **Resiliência:** se o Supabase estiver indisponível, o quiz funciona normalmente; ranking mostra estado de erro e o envio pode ser tentado novamente.
- **Compatibilidade:** últimas 2 versões de Chrome, Edge, Firefox, Safari (incl. iOS).

---

## 9. Arquitetura técnica

### 9.1 Stack
| Camada | Tecnologia |
|---|---|
| Front-end | React 18+ · Vite · TypeScript (strict) |
| Estilo | Tailwind CSS (dark mode via classe `dark`) |
| Roteamento | React Router |
| Estado | React state + `useReducer` para a máquina de estados do quiz (sem Redux) |
| Validação de dados | Zod (schema do banco de perguntas e payloads) |
| Backend / ranking | Supabase (Postgres + RPC + RLS) via `@supabase/supabase-js` |
| Testes | Vitest + React Testing Library; Playwright para E2E do fluxo principal |
| Qualidade | ESLint + Prettier |
| Deploy | Vercel (build estático `vite build`, SPA rewrite para `index.html`) |

### 9.2 Estrutura de pastas
```
/
├─ prd.md
├─ CLAUDE.md                 # convenções do projeto para o Claude Code
├─ index.html
├─ vercel.json               # rewrites SPA
├─ .env.example              # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
├─ supabase/
│  └─ migrations/001_scores.sql
├─ src/
│  ├─ main.tsx
│  ├─ App.tsx
│  ├─ routes/                # Home, Quiz, Result, Review, Leaderboard
│  ├─ components/            # QuestionCard, Timer, AnswerButtons, Feedback, ThemeToggle, ...
│  ├─ data/questions.json    # banco de perguntas
│  ├─ domain/
│  │  ├─ types.ts
│  │  ├─ schema.ts           # Zod
│  │  ├─ scoring.ts          # regras de pontuação (puras)
│  │  ├─ draw.ts             # sorteio/balanceamento (puro)
│  │  └─ quizReducer.ts      # máquina de estados
│  ├─ services/
│  │  ├─ leaderboard.ts      # interface + implementação Supabase
│  │  └─ storage.ts          # localStorage (apelido, histórico, tema)
│  └─ hooks/                 # useTimer, useTheme, useKeyboardShortcuts
└─ tests/
   ├─ unit/                  # scoring, draw, reducer, schema do banco
   └─ e2e/                   # fluxo completo de uma partida
```

### 9.3 Modelo de dados — pergunta (`src/data/questions.json`)
```ts
type Level = 'iniciante' | 'intermediario' | 'avancado';

interface Question {
  id: string;            // ex.: "int-007" (único)
  level: Level;
  topic: string;         // ex.: "CLAUDE.md", "hooks", "negocio"
  statement: string;     // afirmação exibida
  answer: boolean;       // true = Verdadeiro
  explanation: string;   // 2–4 frases
  docUrl: string;        // link da documentação oficial
}
```
Um teste unitário valida o JSON com Zod: IDs únicos, ≥ 20 por nível, `docUrl` em domínio oficial da Anthropic, proporção V/F entre 40–60% por nível.

### 9.4 Máquina de estados do quiz
```
idle → playing(question i) → feedback(i) → playing(i+1) … → finished
         └─ timeout ─────────┘
```
Ações: `START(level, nickname)`, `ANSWER(value, timeLeft)`, `TIMEOUT`, `NEXT`, `RESTART`.
Estado: perguntas sorteadas, índice atual, respostas `{questionId, userAnswer | null, correct, timeLeft, points}`, pontuação total, tempo total.

### 9.5 Backend — Supabase

**Tabela `scores`:**
```sql
create table public.scores (
  id           uuid primary key default gen_random_uuid(),
  nickname     text not null check (char_length(nickname) between 3 and 20),
  level        text not null check (level in ('iniciante','intermediario','avancado','misto')),
  score        int  not null check (score >= 0 and score <= 450),
  correct      int  not null check (correct between 0 and 10),
  total_time_ms int not null check (total_time_ms between 1000 and 300000),
  created_at   timestamptz not null default now()
);
create index scores_level_rank_idx on public.scores (level, score desc, total_time_ms asc, created_at asc);
```

**Segurança (RLS):**
- `alter table scores enable row level security;`
- Policy de **SELECT** pública (anon).
- **Sem INSERT direto**: inserção apenas via função RPC `submit_score(...)` com `security definer`, que:
  - valida limites de pontuação por nível (máximo: iniciante 150, intermediário 300, avançado 450, misto = 4×15 + 3×30 + 3×45 = 285);
  - valida coerência `score` vs `correct` (score ≤ correct × base_max × 1,5);
  - aplica rate limit simples (ex.: máx. 5 envios por apelido a cada 10 min);
  - sanitiza o apelido.
- Função RPC `get_leaderboard(level text, limit int default 10)` retorna o top N ordenado.

> Observação: como o quiz roda inteiramente no cliente, o ranking é "best effort" contra fraude. Validação de plausibilidade no servidor é suficiente para o MVP.

**Abstração no front:** `LeaderboardService` (interface com `submit` e `top`), com implementação `SupabaseLeaderboard` e `LocalLeaderboard` (fallback/testes).

### 9.6 Persistência local (`localStorage`, prefixo `ccquiz:`)
- `ccquiz:nickname` — último apelido.
- `ccquiz:theme` — `light` | `dark` | `system`.
- `ccquiz:history` — últimas 20 partidas `{date, level, score, correct, questionIds}`.

### 9.7 Variáveis de ambiente
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```
Nunca commitar `.env`. Configurar na Vercel (Production e Preview).

---

## 10. Critérios de aceite (MVP)

1. Usuário informa apelido válido, escolhe um nível e recebe 10 perguntas distintas desse nível (ou mix 4/3/3 no Misto).
2. Cada pergunta tem timer de 30s; ao zerar, conta como erro e exibe o feedback.
3. Após responder, o usuário vê certo/errado, explicação, link da doc e pontos ganhos; o timer fica parado até clicar "Próxima".
4. A pontuação segue exatamente a fórmula da seção 5.2 (coberta por testes unitários).
5. A tela de resultado mostra pontuação, acertos, % e tempo total; permite revisar, jogar de novo e enviar ao ranking.
6. A revisão lista as 10 perguntas com resposta do usuário, resposta correta e explicação; há filtro "Só os erros".
7. O ranking mostra top 10 por nível, vindo do Supabase; envios inválidos são rejeitados pela RPC.
8. Com Supabase fora do ar, o quiz funciona e o ranking mostra mensagem de erro amigável.
9. Tema claro/escuro funciona e persiste; quiz jogável só com teclado.
10. `npm run test` e `npm run build` passam; Lighthouse ≥ 90 em Performance e Acessibilidade.

---

## 11. Plano de implementação sugerido (para o Claude Code)

1. **Setup:** Vite + React + TS + Tailwind + ESLint/Prettier + Vitest; `CLAUDE.md` com comandos e convenções.
2. **Domínio:** `types.ts`, `schema.ts`, `scoring.ts`, `draw.ts`, `quizReducer.ts` com testes unitários (TDD).
3. **Conteúdo:** `questions.json` com as 60 perguntas (20 por nível), validadas pelo teste de schema; fatos e links conferidos na documentação oficial.
4. **UI:** rotas e componentes (Home, Quiz, Feedback, Resultado, Revisão), timer, atalhos, tema, acessibilidade.
5. **Ranking:** migration Supabase, RPCs, `LeaderboardService`, tela de Ranking, tratamento de erro.
6. **Qualidade:** testes E2E (Playwright) do fluxo completo; Lighthouse.
7. **Deploy:** `vercel.json`, variáveis de ambiente, deploy na Vercel.

---

## 12. Riscos e mitigações

| Risco | Mitigação |
|---|---|
| Conteúdo desatualizado (Claude Code evolui rápido) | Toda pergunta tem `docUrl`; revisão trimestral; campo `topic` facilita localizar perguntas afetadas |
| Perguntas ambíguas em V/F | Regra de redação: afirmações objetivas; revisão por par antes de publicar |
| Fraude no ranking | RPC com validação de plausibilidade + rate limit; ranking é "best effort" |
| Apelidos ofensivos | Filtro local + check no servidor; possibilidade de remover registros manualmente no Supabase |
| Custo/limites do Supabase free tier | Volume esperado baixo; índices adequados; consultas limitadas ao top 10 |

---

## 13. Roadmap pós-MVP
- **v1.1:** compartilhar resultado (LinkedIn/X), modo estudo sem timer, mais 40 perguntas.
- **v1.2:** login opcional (Supabase Auth), histórico na nuvem, badges.
- **v2.0:** versão em inglês, painel admin de perguntas, analytics de perguntas com maior taxa de erro.

# Quiz Claude Code

Quiz web de **Verdadeiro ou Falso** para testar e aprender [Claude Code](https://code.claude.com/docs). A cada resposta, o jogador vê uma explicação e o link para a documentação oficial.

**▶️ Jogue agora: [quizclaudecodeprojeto.vercel.app](https://quizclaudecodeprojeto.vercel.app)**

> Projeto educacional, sem vínculo oficial com a Anthropic.

## Funcionalidades

- **60 perguntas** em três níveis (20 em cada), mais o modo **Misto**.
- Partidas de **10 afirmações**, com **30 segundos** para cada uma.
- Pontuação que premia acertos rápidos.
- Resultado e revisão das respostas ao final da partida.
- **Ranking público** por nível.
- Tema claro, escuro ou do sistema.
- Layout pensado primeiro para celular e jogável só pelo teclado.
- Sem login e sem cookies de rastreamento: o único dado pessoal é o apelido, enviado só se o jogador quiser entrar no ranking.

## Como jogar

1. Informe um apelido de 3 a 20 caracteres e escolha o nível.
2. Responda se cada afirmação é verdadeira ou falsa antes do tempo acabar. O timer continua correndo se você trocar de aba.
3. Leia a explicação e avance.
4. No final, revise as respostas e, se quiser, envie sua pontuação ao ranking.

| Tecla      | Ação             |
| ---------- | ---------------- |
| `V` ou `←` | Verdadeiro       |
| `F` ou `→` | Falso            |
| `Enter`    | Próxima pergunta |

### Pontuação

Acerto: `base + round(base × 0,5 × tempoRestante / 30)`. Erro ou tempo esgotado: 0.

| Nível         | Base por acerto | Máximo por partida |
| ------------- | --------------: | -----------------: |
| Iniciante     |              10 |                150 |
| Intermediário |              20 |                300 |
| Avançado      |              30 |                450 |
| Misto         |   a da pergunta |                285 |

O Misto sorteia 4 perguntas do Iniciante, 3 do Intermediário e 3 do Avançado. No ranking, o desempate é pelo menor tempo total e, depois, pelo envio mais antigo.

## Tecnologias

React 19 · TypeScript 6 · Vite 8 · Tailwind CSS 4 · React Router 7 · Zod 4 · Supabase · Vitest + React Testing Library · Playwright · ESLint + Prettier · Vercel

## Como rodar

Você precisa de [Git](https://git-scm.com) e [Node.js](https://nodejs.org) 24.15 ou superior (versões LTS), com npm.

```bash
git clone https://github.com/fmpico/quizclaudecodeprojeto.git
cd quizclaudecodeprojeto
npm install
npm run dev
```

Abra o endereço exibido no terminal, normalmente <http://localhost:5173>.

O quiz funciona sem configuração: sem as variáveis do Supabase, o ranking fica salvo apenas no navegador.

### Ranking online (opcional)

1. Crie um projeto no [Supabase](https://supabase.com).
2. No SQL Editor, execute [`supabase/migrations/001_scores.sql`](supabase/migrations/001_scores.sql).
3. Copie `.env.example` para `.env.local` e preencha as variáveis:

   ```dotenv
   VITE_SUPABASE_URL=
   VITE_SUPABASE_ANON_KEY=
   ```

4. Reinicie o servidor de desenvolvimento.

Use somente a chave pública (`anon`). Variáveis `VITE_*` vão para o navegador, então **nunca** use a chave `service_role`. As gravações passam só pela função `submit_score`, que valida a pontuação e limita a frequência de envios.

## Comandos

| Comando              | O que faz                             |
| -------------------- | ------------------------------------- |
| `npm run dev`        | Servidor de desenvolvimento           |
| `npm run build`      | Checagem de tipos e build de produção |
| `npm run preview`    | Serve o build localmente              |
| `npm run test`       | Testes unitários e de componentes     |
| `npm run test:watch` | Testes em modo observação             |
| `npm run test:e2e`   | Testes E2E (desktop e celular)        |
| `npm run lint`       | ESLint                                |
| `npm run format`     | Formata o código com Prettier         |

Antes da primeira execução dos E2E, instale o navegador com `npx playwright install chromium`. Eles usam um Supabase simulado, sem tocar no banco real.

## Estrutura

```text
src/
├── components/   componentes visuais
├── data/         banco de perguntas (questions.json)
├── domain/       regras puras: pontuação, sorteio, validação, estados
├── hooks/        timer, teclado e tema
├── routes/       telas
├── services/     localStorage e ranking
└── state/        contextos do quiz e do ranking
supabase/         migração SQL e verificações manuais
tests/            testes unitários e E2E
```

O estado da partida é uma máquina de estados em `useReducer`. Se o Supabase ficar fora do ar, o quiz continua funcionando e só o ranking mostra erro, com opção de tentar novamente.

## Contribuindo com perguntas

As perguntas ficam em [`src/data/questions.json`](src/data/questions.json). Cada uma deve:

- ser objetiva e verificada na documentação oficial atual;
- ter explicação de 2 a 4 frases e `docUrl` em um domínio oficial da Anthropic;
- ter um `id` único, como `int-007`, e manter entre 40% e 60% de respostas verdadeiras no nível.

Rode `npm run test` para validar o banco.

## Documentação

- [`prd.md`](prd.md): especificação do MVP e roadmap.
- [`CLAUDE.md`](CLAUDE.md): arquitetura e convenções para o Claude Code.

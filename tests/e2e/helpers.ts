import { readFileSync } from 'node:fs';
import { expect, type Page, type Request } from '@playwright/test';
import { E2E_SUPABASE_URL } from './constants';

// ---------------------------------------------------------------------------
// Respostas corretas, lidas do banco real (o sorteio é aleatório a cada partida)
// ---------------------------------------------------------------------------

interface BankQuestion {
  statement: string;
  answer: boolean;
}

const bank = JSON.parse(
  readFileSync(new URL('../../src/data/questions.json', import.meta.url), 'utf8'),
) as BankQuestion[];
const answerByStatement = new Map(bank.map((q) => [q.statement, q.answer]));

/** Resposta correta da pergunta exibida (o enunciado é o único h2 da tela do quiz). */
export async function currentAnswer(page: Page): Promise<boolean> {
  const statement = (await page.getByRole('heading', { level: 2 }).textContent())?.trim() ?? '';
  const answer = answerByStatement.get(statement);
  if (answer === undefined) throw new Error(`Pergunta não encontrada no banco: "${statement}"`);
  return answer;
}

// ---------------------------------------------------------------------------
// Fluxo do jogo
// ---------------------------------------------------------------------------

export const LEVEL_BUTTON = {
  iniciante: /^Iniciante/,
  intermediario: /^Intermediário/,
  avancado: /^Avançado/,
  misto: /^Misto/,
} as const;

/** Abre a home com o relógio falso instalado e começa uma partida. */
export async function startGame(
  page: Page,
  { nickname = 'Ana E2E', level = 'avancado' as keyof typeof LEVEL_BUTTON } = {},
) {
  await page.clock.install();
  await page.goto('/');
  await page.getByLabel('Seu apelido').fill(nickname);
  await page.getByRole('button', { name: LEVEL_BUTTON[level] }).click();
  await expect(page.getByText('Pergunta 1/10')).toBeVisible();
}

/**
 * Joga as 10 perguntas só com o teclado. `wrong` = números (1–10) das perguntas a errar.
 * Avança o relógio 2 s antes de cada resposta: partidas instantâneas seriam recusadas pelo
 * ranking (mínimo de 5 s no total).
 */
export async function playAll(page: Page, { wrong = [] as number[] } = {}) {
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Pergunta ${i}/10`)).toBeVisible();
    await page.clock.fastForward(2_000);
    const correct = await currentAnswer(page);
    const answer = wrong.includes(i) ? !correct : correct;
    await page.keyboard.press(answer ? 'v' : 'f');
    await expect(page.getByRole('heading', { level: 3 })).toContainText(
      wrong.includes(i) ? 'Você errou' : 'Você acertou!',
    );
    await page.keyboard.press('Enter');
  }
  await expect(page).toHaveURL(/\/resultado$/);
}

// ---------------------------------------------------------------------------
// Supabase falso (PostgREST) — intercepta as RPCs que o supabase-js chama
// ---------------------------------------------------------------------------

interface Row {
  id: string;
  nickname: string;
  level: string;
  score: number;
  correct: number;
  total_time_ms: number;
  created_at: string;
}

export type SupabaseMode = 'ok' | 'down' | 'rate_limited' | 'rejected';

export interface SupabaseMock {
  rows: Row[];
  submissions: Record<string, unknown>[];
  setMode(mode: SupabaseMode): void;
}

const order = (a: Row, b: Row) =>
  b.score - a.score ||
  a.total_time_ms - b.total_time_ms ||
  a.created_at.localeCompare(b.created_at);

function postgrestError(code: string, message: string) {
  return {
    status: 400,
    contentType: 'application/json',
    body: JSON.stringify({ code, message, details: null, hint: null }),
  };
}

/**
 * Instala o Supabase falso na página. Qualquer outra requisição a *.supabase.co é abortada,
 * garantindo que nenhum teste fala com um servidor real.
 */
export async function mockSupabase(page: Page, seed: Row[] = []): Promise<SupabaseMock> {
  const mock: SupabaseMock & { mode: SupabaseMode } = {
    rows: [...seed],
    submissions: [],
    mode: 'ok',
    setMode(mode) {
      this.mode = mode;
    },
  };

  await page.route('**/*.supabase.co/**', (route) => route.abort('blockedbyclient'));

  await page.route(`${E2E_SUPABASE_URL}/rest/v1/rpc/*`, async (route, request: Request) => {
    if (mock.mode === 'down') return route.abort('connectionrefused');
    const fn = new URL(request.url()).pathname.split('/').pop();
    const args = (request.postDataJSON() ?? {}) as Record<string, unknown>;

    if (fn === 'get_leaderboard') {
      const top = mock.rows
        .filter((r) => r.level === args.p_level)
        .sort(order)
        .slice(0, Number(args.p_limit ?? 10));
      return route.fulfill({ json: top });
    }

    if (fn === 'submit_score') {
      mock.submissions.push(args);
      if (mock.mode === 'rate_limited') {
        return route.fulfill(postgrestError('P0429', 'muitos envios, tente mais tarde'));
      }
      if (mock.mode === 'rejected') {
        return route.fulfill(postgrestError('P0422', 'pontuação inválida'));
      }
      const row: Row = {
        id: `e2e-${mock.rows.length + 1}`,
        nickname: String(args.p_nickname),
        level: String(args.p_level),
        score: Number(args.p_score),
        correct: Number(args.p_correct),
        total_time_ms: Number(args.p_total_time_ms),
        created_at: new Date(Date.now() + mock.rows.length).toISOString(),
      };
      mock.rows.push(row);
      const rank =
        mock.rows
          .filter((r) => r.level === row.level)
          .sort(order)
          .indexOf(row) + 1;
      return route.fulfill({ json: [{ score_id: row.id, score_rank: rank }] });
    }

    return route.fulfill({ status: 404, json: { message: `rpc desconhecida: ${fn}` } });
  });

  return mock;
}

export function seedRow(patch: Partial<Row>): Row {
  return {
    id: `seed-${Math.random().toString(36).slice(2)}`,
    nickname: 'Seed',
    level: 'avancado',
    score: 100,
    correct: 5,
    total_time_ms: 60_000,
    created_at: '2026-11-01T10:00:00.000Z',
    ...patch,
  };
}

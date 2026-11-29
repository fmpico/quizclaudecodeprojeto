import { describe, expect, it, vi } from 'vitest';
import type { ScoreSubmission } from '../../src/domain/leaderboard';
import {
  LeaderboardError,
  LocalLeaderboard,
  SupabaseLeaderboard,
  createLeaderboardService,
  type RpcClient,
} from '../../src/services/leaderboard';

const submission = (patch: Partial<ScoreSubmission> = {}): ScoreSubmission => ({
  nickname: 'Ana',
  level: 'avancado',
  score: 40,
  correct: 1,
  totalTimeMs: 10_000,
  ...patch,
});

type Reply = { data: unknown; error: { code?: string; message: string } | null };

function fakeClient(reply: (fn: string, args: Record<string, unknown>) => Reply | Promise<Reply>) {
  const rpc = vi.fn((fn: string, args: Record<string, unknown>) => ({
    abortSignal: () => Promise.resolve(reply(fn, args)),
  }));
  return { client: { rpc } satisfies RpcClient, rpc };
}

describe('createLeaderboardService', () => {
  it('usa o ranking local sem variáveis do Supabase', () => {
    expect(createLeaderboardService({}).kind).toBe('local');
    expect(
      createLeaderboardService({ VITE_SUPABASE_URL: ' ', VITE_SUPABASE_ANON_KEY: 'k' }).kind,
    ).toBe('local');
  });

  it('usa o Supabase quando configurado', () => {
    const service = createLeaderboardService({
      VITE_SUPABASE_URL: 'https://x.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'anon',
    });
    expect(service.kind).toBe('supabase');
  });
});

describe('LocalLeaderboard', () => {
  it('ordena, filtra por nível e calcula a posição', async () => {
    const lb = new LocalLeaderboard();
    await lb.submit(submission({ nickname: 'Bia', score: 45 }));
    const r = await lb.submit(submission({ nickname: 'Ana', score: 40 }));
    await lb.submit(submission({ nickname: 'Caio', level: 'iniciante', score: 15 }));
    expect(r.rank).toBe(2);
    const top = await lb.top('avancado');
    expect(top.map((e) => e.nickname)).toEqual(['Bia', 'Ana']);
    expect(await lb.top('misto')).toEqual([]);
  });

  it('rejeita envios implausíveis', async () => {
    await expect(new LocalLeaderboard().submit(submission({ score: 999 }))).rejects.toMatchObject({
      kind: 'rejected',
    });
  });

  it('grava o apelido normalizado (NFC, sem espaços extras)', async () => {
    const lb = new LocalLeaderboard();
    await lb.submit(submission({ nickname: '  José   Dev ' }));
    expect((await lb.top('avancado'))[0]?.nickname).toBe('José Dev');
  });

  it('ignora entradas corrompidas no localStorage em vez de quebrar', async () => {
    const lb = new LocalLeaderboard();
    await lb.submit(submission({ nickname: 'Bia' }));
    const stored = JSON.parse(
      localStorage.getItem('ccquiz:local-leaderboard') ?? '[]',
    ) as unknown[];
    localStorage.setItem(
      'ccquiz:local-leaderboard',
      JSON.stringify([...stored, { id: 'x', level: 'avancado', score: 999 }, null, 'lixo']),
    );
    const top = await lb.top('avancado');
    expect(top.map((e) => e.nickname)).toEqual(['Bia']);
    await expect(lb.submit(submission({ nickname: 'Ana' }))).resolves.toMatchObject({ rank: 2 });
  });
});

describe('SupabaseLeaderboard', () => {
  it('envia via RPC submit_score e devolve id e posição', async () => {
    const { client, rpc } = fakeClient(() => ({
      data: [{ score_id: 'uuid-1', score_rank: '3' }],
      error: null,
    }));
    const lb = new SupabaseLeaderboard(async () => client);
    await expect(lb.submit(submission())).resolves.toEqual({ id: 'uuid-1', rank: 3 });
    expect(rpc).toHaveBeenCalledWith('submit_score', {
      p_nickname: 'Ana',
      p_level: 'avancado',
      p_score: 40,
      p_correct: 1,
      p_total_time_ms: 10_000,
    });
  });

  it('não chama o servidor para envios implausíveis', async () => {
    const { client, rpc } = fakeClient(() => ({ data: null, error: null }));
    const lb = new SupabaseLeaderboard(async () => client);
    await expect(lb.submit(submission({ score: 999 }))).rejects.toBeInstanceOf(LeaderboardError);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('converte as linhas de get_leaderboard', async () => {
    const { client } = fakeClient(() => ({
      data: [
        {
          id: 'a',
          nickname: 'Ana',
          level: 'misto',
          score: 200,
          correct: 8,
          total_time_ms: 45000,
          created_at: '2026-11-27T10:00:00Z',
        },
      ],
      error: null,
    }));
    const top = await new SupabaseLeaderboard(async () => client).top('misto');
    expect(top).toEqual([
      {
        id: 'a',
        nickname: 'Ana',
        level: 'misto',
        score: 200,
        correct: 8,
        totalTimeMs: 45000,
        createdAt: '2026-11-27T10:00:00Z',
      },
    ]);
  });

  it.each([
    ['P0429', 'rate_limited'],
    ['P0422', 'rejected'],
    ['23514', 'rejected'],
    ['PGRST301', 'unavailable'],
  ])('mapeia o erro %s para %s', async (code, kind) => {
    const { client } = fakeClient(() => ({ data: null, error: { code, message: 'x' } }));
    await expect(
      new SupabaseLeaderboard(async () => client).submit(submission()),
    ).rejects.toMatchObject({ kind });
  });

  it('trata falha de rede como indisponível', async () => {
    const { client } = fakeClient(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(new SupabaseLeaderboard(async () => client).top('misto')).rejects.toMatchObject({
      kind: 'unavailable',
    });
  });

  it('tenta carregar o cliente de novo se a primeira carga falhar', async () => {
    const { client } = fakeClient(() => ({ data: [], error: null }));
    const create = vi
      .fn<() => Promise<RpcClient>>()
      .mockRejectedValueOnce(new Error('chunk load failed'))
      .mockResolvedValue(client);
    const lb = new SupabaseLeaderboard(create);
    await expect(lb.top('misto')).rejects.toMatchObject({ kind: 'unavailable' });
    await expect(lb.top('misto')).resolves.toEqual([]);
    expect(create).toHaveBeenCalledTimes(2);
  });
});

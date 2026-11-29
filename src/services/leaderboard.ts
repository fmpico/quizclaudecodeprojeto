import {
  compareEntries,
  validateSubmission,
  type LeaderboardEntry,
  type ScoreSubmission,
  type SubmitResult,
} from '../domain/leaderboard';
import { validateNickname } from '../domain/nickname';
import { GAME_LEVELS, type GameLevel } from '../domain/types';

export interface LeaderboardService {
  /** "supabase" = ranking global; "local" = só neste navegador (Supabase não configurado). */
  readonly kind: 'supabase' | 'local';
  submit(submission: ScoreSubmission): Promise<SubmitResult>;
  top(level: GameLevel, limit?: number): Promise<LeaderboardEntry[]>;
}

export type LeaderboardErrorKind = 'unavailable' | 'rejected' | 'rate_limited';

export class LeaderboardError extends Error {
  readonly kind: LeaderboardErrorKind;
  constructor(kind: LeaderboardErrorKind, message: string) {
    super(message);
    this.name = 'LeaderboardError';
    this.kind = kind;
  }
}

const MESSAGES: Record<LeaderboardErrorKind, string> = {
  unavailable: 'Não foi possível conectar ao ranking. Tente novamente em instantes.',
  rejected: 'O ranking recusou esta pontuação.',
  rate_limited: 'Muitos envios ao ranking agora. Aguarde alguns minutos e tente de novo.',
};

export function errorMessage(error: unknown): string {
  return error instanceof LeaderboardError ? error.message : MESSAGES.unavailable;
}

function checkSubmission(submission: ScoreSubmission): void {
  const problem = validateSubmission(submission);
  if (problem) throw new LeaderboardError('rejected', `${MESSAGES.rejected} ${problem}`);
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------

type RpcResponse = { data: unknown; error: { code?: string; message: string } | null };

/** Subconjunto do cliente supabase-js usado aqui (facilita testes com um cliente falso). */
export interface RpcClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): { abortSignal(signal: AbortSignal): PromiseLike<RpcResponse> };
}

const REQUEST_TIMEOUT_MS = 8_000;

interface ScoreRow {
  id: string;
  nickname: string;
  level: GameLevel;
  score: number;
  correct: number;
  total_time_ms: number;
  created_at: string;
}

export class SupabaseLeaderboard implements LeaderboardService {
  readonly kind = 'supabase';
  private client: Promise<RpcClient> | null = null;

  constructor(private readonly createClient: () => Promise<RpcClient>) {}

  private getClient(): Promise<RpcClient> {
    this.client ??= this.createClient().catch((error: unknown) => {
      this.client = null; // permite nova tentativa se o chunk não carregou
      throw error;
    });
    return this.client;
  }

  private async call(fn: string, args: Record<string, unknown>): Promise<unknown> {
    let response: RpcResponse;
    try {
      const client = await this.getClient();
      response = await client.rpc(fn, args).abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS));
    } catch {
      throw new LeaderboardError('unavailable', MESSAGES.unavailable);
    }
    if (response.error) {
      const code = response.error.code;
      if (code === 'P0429') throw new LeaderboardError('rate_limited', MESSAGES.rate_limited);
      if (code === 'P0422' || code === '23514') {
        throw new LeaderboardError('rejected', MESSAGES.rejected);
      }
      throw new LeaderboardError('unavailable', MESSAGES.unavailable);
    }
    return response.data;
  }

  async submit(submission: ScoreSubmission): Promise<SubmitResult> {
    checkSubmission(submission);
    const data = await this.call('submit_score', {
      p_nickname: submission.nickname,
      p_level: submission.level,
      p_score: submission.score,
      p_correct: submission.correct,
      p_total_time_ms: submission.totalTimeMs,
    });
    const row = (Array.isArray(data) ? data[0] : data) as
      { score_id: string; score_rank: number | string } | undefined;
    if (!row?.score_id) throw new LeaderboardError('unavailable', MESSAGES.unavailable);
    return { id: row.score_id, rank: Number(row.score_rank) };
  }

  async top(level: GameLevel, limit = 10): Promise<LeaderboardEntry[]> {
    const data = await this.call('get_leaderboard', { p_level: level, p_limit: limit });
    return (Array.isArray(data) ? (data as ScoreRow[]) : []).map((row) => ({
      id: row.id,
      nickname: row.nickname,
      level: row.level,
      score: row.score,
      correct: row.correct,
      totalTimeMs: row.total_time_ms,
      createdAt: row.created_at,
    }));
  }
}

// ---------------------------------------------------------------------------
// Local (fallback sem Supabase configurado, e testes)
// ---------------------------------------------------------------------------

const LOCAL_KEY = 'ccquiz:local-leaderboard';
const LOCAL_LIMIT = 200;

/** O localStorage pode ter sido editado ou corrompido: só aceita entradas bem formadas. */
function isLeaderboardEntry(value: unknown): value is LeaderboardEntry {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.nickname === 'string' &&
    GAME_LEVELS.includes(v.level as GameLevel) &&
    Number.isFinite(v.score) &&
    Number.isFinite(v.correct) &&
    Number.isFinite(v.totalTimeMs) &&
    typeof v.createdAt === 'string'
  );
}

export class LocalLeaderboard implements LeaderboardService {
  readonly kind = 'local';

  private read(): LeaderboardEntry[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter(isLeaderboardEntry) : [];
    } catch {
      return [];
    }
  }

  async submit(submission: ScoreSubmission): Promise<SubmitResult> {
    checkSubmission(submission);
    // Já validado acima; usa a forma normalizada (NFC, sem espaços extras), como o servidor.
    const nick = validateNickname(submission.nickname);
    const entry: LeaderboardEntry = {
      ...submission,
      nickname: nick.ok ? nick.value : submission.nickname,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    const all = [...this.read(), entry].sort(compareEntries).slice(0, LOCAL_LIMIT);
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
    } catch {
      throw new LeaderboardError('unavailable', MESSAGES.unavailable);
    }
    const rank = all.filter((e) => e.level === entry.level).findIndex((e) => e.id === entry.id) + 1;
    return { id: entry.id, rank };
  }

  async top(level: GameLevel, limit = 10): Promise<LeaderboardEntry[]> {
    return this.read()
      .filter((e) => e.level === level)
      .sort(compareEntries)
      .slice(0, limit);
  }
}

/** Usa o Supabase quando as variáveis de ambiente existem; senão, o ranking local. */
export function createLeaderboardService(
  env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string } = import.meta.env,
): LeaderboardService {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return new LocalLeaderboard();
  return new SupabaseLeaderboard(async () => {
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }) as unknown as RpcClient;
  });
}

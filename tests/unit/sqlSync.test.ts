import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import migration from '../../supabase/migrations/001_scores.sql?raw';
import vercelJson from '../../vercel.json?raw';
import { TOTAL_TIME_RANGE_MS } from '../../src/domain/leaderboard';
import { BLOCKED_PREFIXES, BLOCKED_WORDS } from '../../src/domain/nickname';
import { maxScore } from '../../src/domain/scoring';
import { GAME_LEVELS } from '../../src/domain/types';

/**
 * Regras duplicadas entre o cliente e arquivos que não são TypeScript. Estes testes falham
 * quando um lado muda sem o outro.
 */

function sqlArray(variable: string): string[] {
  const match = migration.match(
    new RegExp(`${variable}\\s+text\\[\\]\\s*:=\\s*array\\[([^\\]]*)\\]`),
  );
  if (!match?.[1]) throw new Error(`array ${variable} não encontrado na migration`);
  return [...match[1].matchAll(/'([^']*)'/g)].map((m) => m[1]!);
}

describe('migration 001_scores.sql ↔ domínio', () => {
  it('filtro de apelidos usa as mesmas listas do cliente', () => {
    expect(sqlArray('v_words').sort()).toEqual([...BLOCKED_WORDS].sort());
    expect(sqlArray('v_prefixes').sort()).toEqual([...BLOCKED_PREFIXES].sort());
  });

  it('faixa de tempo total é a mesma', () => {
    const [min, max] = TOTAL_TIME_RANGE_MS;
    const occurrences = migration.match(/total_time_ms (?:not )?between (\d+) and (\d+)/g) ?? [];
    expect(occurrences.length).toBeGreaterThanOrEqual(2);
    for (const o of occurrences) expect(o).toMatch(new RegExp(`between ${min} and ${max}$`));
  });

  it('pontuação máxima por nível é a mesma', () => {
    for (const level of GAME_LEVELS) {
      expect(migration).toMatch(new RegExp(`when '${level}' then ${maxScore(level)}\\b`));
    }
  });
});

describe('vercel.json ↔ index.html', () => {
  it('a CSP libera exatamente o script de tema inline', async () => {
    const script = indexHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(script).toBeDefined();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script));
    const hash = `sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}`;
    const config = JSON.parse(vercelJson) as {
      headers: { headers: { key: string; value: string }[] }[];
    };
    const csp = config.headers
      .flatMap((h) => h.headers)
      .find((h) => h.key === 'Content-Security-Policy')?.value;
    expect(csp).toContain(`'${hash}'`);
  });
});

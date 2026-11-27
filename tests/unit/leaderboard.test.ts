import { describe, expect, it } from 'vitest';
import {
  compareEntries,
  validateSubmission,
  type ScoreSubmission,
} from '../../src/domain/leaderboard';

const valid: ScoreSubmission = {
  nickname: 'Ana',
  level: 'avancado',
  score: 40,
  correct: 1,
  totalTimeMs: 10_000,
};

describe('validateSubmission (espelha a RPC submit_score)', () => {
  it('aceita envios plausíveis', () => {
    expect(validateSubmission(valid)).toBeNull();
    expect(validateSubmission({ ...valid, score: 450, correct: 10 })).toBeNull();
    expect(validateSubmission({ ...valid, score: 0, correct: 0 })).toBeNull();
    expect(validateSubmission({ ...valid, level: 'misto', score: 285, correct: 10 })).toBeNull();
    // misto: 1 acerto pode valer de 10 (iniciante, sem bônus) a 45 (avançado, bônus máximo)
    expect(validateSubmission({ ...valid, level: 'misto', score: 10, correct: 1 })).toBeNull();
  });

  it.each([
    ['acima do máximo do nível', { level: 'iniciante', score: 151, correct: 10 }],
    ['misto acima de 285', { level: 'misto', score: 286, correct: 10 }],
    ['incoerente com os acertos (alto demais)', { score: 100, correct: 2 }],
    ['incoerente com os acertos (baixo demais)', { score: 20, correct: 1 }],
    ['acertos acima de 10', { correct: 11, score: 330 }],
    ['pontuação negativa', { score: -1, correct: 0 }],
    ['não inteiro', { score: 40.5 }],
    ['tempo curto demais', { totalTimeMs: 999 }],
    ['tempo longo demais', { totalTimeMs: 300_001 }],
    ['nível inexistente', { level: 'expert' }],
    ['apelido inválido', { nickname: 'a' }],
  ] as const)('rejeita %s', (_, patch) => {
    expect(validateSubmission({ ...valid, ...patch } as ScoreSubmission)).not.toBeNull();
  });
});

describe('compareEntries', () => {
  it('ordena por pontuação desc, tempo asc e data asc', () => {
    const e = (score: number, totalTimeMs: number, createdAt: string) => ({
      score,
      totalTimeMs,
      createdAt,
    });
    const list = [
      e(100, 5000, '2026-11-27T10:00:00Z'),
      e(200, 9000, '2026-11-27T10:00:00Z'),
      e(200, 3000, '2026-11-27T12:00:00Z'),
      e(200, 3000, '2026-11-27T11:00:00Z'),
    ];
    expect(list.sort(compareEntries)).toEqual([
      e(200, 3000, '2026-11-27T11:00:00Z'),
      e(200, 3000, '2026-11-27T12:00:00Z'),
      e(200, 9000, '2026-11-27T10:00:00Z'),
      e(100, 5000, '2026-11-27T10:00:00Z'),
    ]);
  });
});

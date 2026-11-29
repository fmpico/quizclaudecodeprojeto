import { describe, expect, it } from 'vitest';
import {
  compareEntries,
  maxScoreForTime,
  validateSubmission,
  type ScoreSubmission,
} from '../../src/domain/leaderboard';
import { compositionFor, elapsedMs, pointsFor } from '../../src/domain/scoring';
import { GAME_LEVELS, QUESTIONS_PER_GAME, type Level } from '../../src/domain/types';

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
    ['tempo curto demais', { totalTimeMs: 4_999 }],
    // 450 exige ~0 s por pergunta; com 150 s de jogo o máximo possível é 380.
    ['pontuação alta demais para o tempo', { score: 450, correct: 10, totalTimeMs: 150_000 }],
    [
      'misto alto demais para o tempo',
      { level: 'misto', score: 285, correct: 10, totalTimeMs: 200_000 },
    ],
    ['tempo longo demais', { totalTimeMs: 300_001 }],
    ['nível inexistente', { level: 'expert' }],
    ['apelido inválido', { nickname: 'a' }],
  ] as const)('rejeita %s', (_, patch) => {
    expect(validateSubmission({ ...valid, ...patch } as ScoreSubmission)).not.toBeNull();
  });
});

describe('maxScoreForTime', () => {
  it('é exatamente o teto da fórmula de pontuação', () => {
    // 10 acertos no avançado, 150 s no total: 300 + 15 × 150/30 + 0,5 × 10
    expect(maxScoreForTime('avancado', 10, 150_000)).toBe(380);
    expect(
      validateSubmission({ ...valid, score: 380, correct: 10, totalTimeMs: 150_000 }),
    ).toBeNull();
    expect(
      validateSubmission({ ...valid, score: 381, correct: 10, totalTimeMs: 150_000 }),
    ).not.toBeNull();
  });

  it('nunca recusa uma partida real (simulação com tempos e acertos aleatórios)', () => {
    let seed = 42;
    const rand = () => (seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31) / 2 ** 31;
    for (let game = 0; game < 2_000; game++) {
      const level = GAME_LEVELS[game % GAME_LEVELS.length]!;
      // Níveis das 10 perguntas, como o sorteio entrega (misto = 4/3/3, em ordem aleatória).
      const questionLevels = Object.entries(compositionFor(level))
        .flatMap(([l, n]) => Array<Level>(n).fill(l as Level))
        .sort(() => rand() - 0.5);
      let score = 0;
      let correct = 0;
      let totalTimeMs = 0;
      for (const questionLevel of questionLevels) {
        // 30% de chance de usar o tempo quase todo; senão, uma resposta rápida (≥ 500 ms).
        const timeLeftMs = Math.floor(rand() * (rand() < 0.3 ? 2_000 : 29_500));
        const right = rand() < 0.7;
        score += pointsFor(questionLevel, right, timeLeftMs);
        correct += right ? 1 : 0;
        totalTimeMs += elapsedMs(timeLeftMs);
      }
      expect(questionLevels).toHaveLength(QUESTIONS_PER_GAME);
      expect(
        validateSubmission({ nickname: 'Ana', level, score, correct, totalTimeMs }),
        `${level} ${score} ${correct} ${totalTimeMs}`,
      ).toBeNull();
    }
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

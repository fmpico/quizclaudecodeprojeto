import { describe, expect, it } from 'vitest';
import { maxScore, pointsFor, summarize } from '../../src/domain/scoring';
import type { AnswerRecord } from '../../src/domain/types';

describe('pointsFor', () => {
  it('segue o exemplo do PRD: avançado com 20s restantes vale 40', () => {
    expect(pointsFor('avancado', true, 20_000)).toBe(40);
  });

  it('vale a base sem tempo restante e 1,5× a base com tempo cheio', () => {
    expect(pointsFor('iniciante', true, 0)).toBe(10);
    expect(pointsFor('iniciante', true, 30_000)).toBe(15);
    expect(pointsFor('intermediario', true, 30_000)).toBe(30);
    expect(pointsFor('avancado', true, 30_000)).toBe(45);
  });

  it('arredonda o bônus', () => {
    // 10 × 0,5 × 13/30 = 2,17 → 2
    expect(pointsFor('iniciante', true, 13_000)).toBe(12);
    // 20 × 0,5 × 4,5/30 = 1,5 → 2
    expect(pointsFor('intermediario', true, 4_500)).toBe(22);
  });

  it('erro ou tempo esgotado vale 0', () => {
    expect(pointsFor('avancado', false, 29_000)).toBe(0);
    expect(pointsFor('avancado', false, 0)).toBe(0);
  });

  it('limita o tempo restante a [0, 30s]', () => {
    expect(pointsFor('avancado', true, 99_000)).toBe(45);
    expect(pointsFor('avancado', true, -5_000)).toBe(30);
  });
});

describe('maxScore', () => {
  it('bate com os limites da RPC do Supabase', () => {
    expect(maxScore('iniciante')).toBe(150);
    expect(maxScore('intermediario')).toBe(300);
    expect(maxScore('avancado')).toBe(450);
    expect(maxScore('misto')).toBe(285);
  });
});

describe('summarize', () => {
  const answers: AnswerRecord[] = [
    { questionId: 'a', userAnswer: true, correct: true, timeLeftMs: 20_000, points: 40 },
    { questionId: 'b', userAnswer: false, correct: false, timeLeftMs: 25_000, points: 0 },
    { questionId: 'c', userAnswer: null, correct: false, timeLeftMs: 0, points: 0 },
    { questionId: 'd', userAnswer: true, correct: true, timeLeftMs: 30_000, points: 15 },
  ];

  it('calcula pontuação, acertos, % e tempo total', () => {
    expect(summarize(answers)).toEqual({
      score: 55,
      correct: 2,
      total: 4,
      percent: 50,
      totalTimeMs: 10_000 + 5_000 + 30_000 + 0,
    });
  });

  it('lida com lista vazia', () => {
    expect(summarize([])).toEqual({ score: 0, correct: 0, total: 0, percent: 0, totalTimeMs: 0 });
  });
});

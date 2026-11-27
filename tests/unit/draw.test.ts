import { describe, expect, it } from 'vitest';
import { drawQuestions, recentQuestionIds, shuffle } from '../../src/domain/draw';
import { LEVELS, type GameLevel, type HistoryEntry } from '../../src/domain/types';
import { makeBank, seededRng } from './fixtures';

const SEEDS = Array.from({ length: 200 }, (_, i) => i);

describe('shuffle', () => {
  it('mantém os mesmos elementos sem alterar o original', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = shuffle(items, seededRng(1));
    expect([...result].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('é determinístico com o mesmo RNG', () => {
    expect(shuffle([1, 2, 3, 4, 5], seededRng(7))).toEqual(shuffle([1, 2, 3, 4, 5], seededRng(7)));
  });
});

describe('drawQuestions', () => {
  const bank = makeBank();

  it.each(LEVELS)('sorteia 10 perguntas distintas do nível %s', (level) => {
    for (const seed of SEEDS) {
      const qs = drawQuestions(bank, level, { rng: seededRng(seed) });
      expect(qs).toHaveLength(10);
      expect(new Set(qs.map((q) => q.id)).size).toBe(10);
      expect(qs.every((q) => q.level === level)).toBe(true);
    }
  });

  it('no misto sorteia 4 iniciante, 3 intermediário e 3 avançado', () => {
    for (const seed of SEEDS) {
      const qs = drawQuestions(bank, 'misto', { rng: seededRng(seed) });
      const count = (l: string) => qs.filter((q) => q.level === l).length;
      expect([count('iniciante'), count('intermediario'), count('avancado')]).toEqual([4, 3, 3]);
    }
  });

  it.each<GameLevel>([...LEVELS, 'misto'])('mantém entre 4 e 6 verdadeiras (%s)', (level) => {
    for (const seed of SEEDS) {
      const trues = drawQuestions(bank, level, { rng: seededRng(seed) }).filter((q) => q.answer);
      expect(trues.length).toBeGreaterThanOrEqual(4);
      expect(trues.length).toBeLessThanOrEqual(6);
    }
  });

  it('balanceia mesmo com um banco desbalanceado', () => {
    for (const [perLevel, trueCount] of [
      [20, 16],
      [20, 4],
    ] as const) {
      const skewed = makeBank(perLevel, trueCount);
      for (const seed of SEEDS) {
        const trues = drawQuestions(skewed, 'misto', { rng: seededRng(seed) }).filter(
          (q) => q.answer,
        );
        expect(trues.length).toBeGreaterThanOrEqual(4);
        expect(trues.length).toBeLessThanOrEqual(6);
      }
    }
  });

  it('evita perguntas recentes quando o banco permite', () => {
    const recent = new Set(
      bank
        .filter((q) => q.level === 'avancado')
        .slice(5, 15) // 5 verdadeiras + 5 falsas
        .map((q) => q.id),
    );
    for (const seed of SEEDS) {
      const qs = drawQuestions(bank, 'avancado', { recentIds: recent, rng: seededRng(seed) });
      expect(qs.some((q) => recent.has(q.id))).toBe(false);
    }
  });

  it('reutiliza recentes quando não há perguntas novas suficientes', () => {
    const recent = new Set(
      bank
        .filter((q) => q.level === 'avancado')
        .slice(3, 18) // sobram 5 novas: 3 verdadeiras + 2 falsas
        .map((q) => q.id),
    );
    const qs = drawQuestions(bank, 'avancado', { recentIds: recent, rng: seededRng(3) });
    expect(qs).toHaveLength(10);
    expect(qs.filter((q) => !recent.has(q.id))).toHaveLength(5);
  });

  it('falha se o banco não tem perguntas suficientes', () => {
    expect(() => drawQuestions(makeBank(5), 'iniciante')).toThrow(/insuficiente/);
  });
});

describe('recentQuestionIds', () => {
  const entry = (level: GameLevel, ids: string[]): HistoryEntry => ({
    date: '2026-11-27T00:00:00Z',
    level,
    score: 0,
    correct: 0,
    questionIds: ids,
  });

  it('usa só as 2 partidas mais recentes do mesmo nível', () => {
    const history = [
      entry('avancado', ['a1']),
      entry('iniciante', ['i1']),
      entry('avancado', ['a2']),
      entry('avancado', ['a3']),
    ];
    expect([...recentQuestionIds(history, 'avancado')]).toEqual(['a1', 'a2']);
  });
});

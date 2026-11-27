import { describe, expect, it } from 'vitest';
import bank from '../../src/data/questions.json';
import { drawQuestions } from '../../src/domain/draw';
import { questionBankSchema } from '../../src/domain/schema';
import { GAME_LEVELS } from '../../src/domain/types';
import { seededRng } from './fixtures';

describe('banco de perguntas (src/data/questions.json)', () => {
  it('é válido segundo o schema', () => {
    const result = questionBankSchema.safeParse(bank);
    expect(result.success ? [] : result.error.issues).toEqual([]);
  });

  it('não repete afirmações', () => {
    const statements = bank.map((q) => q.statement.trim().toLowerCase());
    expect(new Set(statements).size).toBe(statements.length);
  });

  it.each(GAME_LEVELS)('permite sortear partidas válidas no nível %s', (level) => {
    const questions = questionBankSchema.parse(bank);
    for (let seed = 0; seed < 50; seed++) {
      const drawn = drawQuestions(questions, level, { rng: seededRng(seed) });
      const trues = drawn.filter((q) => q.answer).length;
      expect(drawn).toHaveLength(10);
      expect(trues).toBeGreaterThanOrEqual(4);
      expect(trues).toBeLessThanOrEqual(6);
    }
  });
});

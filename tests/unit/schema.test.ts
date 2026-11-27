import { describe, expect, it } from 'vitest';
import { isOfficialDocUrl, questionBankSchema, questionSchema } from '../../src/domain/schema';
import { makeBank, makeQuestion } from './fixtures';

describe('questionSchema', () => {
  it('aceita uma pergunta válida', () => {
    expect(questionSchema.safeParse(makeQuestion('avancado', 1, true)).success).toBe(true);
  });

  it('rejeita prefixo de id incompatível com o nível', () => {
    const q = { ...makeQuestion('avancado', 1, true), id: 'ini-001' };
    expect(questionSchema.safeParse(q).success).toBe(false);
  });

  it('rejeita campos extras', () => {
    const q = { ...makeQuestion('avancado', 1, true), extra: 1 };
    expect(questionSchema.safeParse(q).success).toBe(false);
  });
});

describe('isOfficialDocUrl', () => {
  it.each([
    ['https://code.claude.com/docs/en/hooks', true],
    ['https://docs.claude.com/en/docs/claude-code/overview', true],
    ['https://www.anthropic.com/claude-code', true],
    ['http://code.claude.com/docs/en/hooks', false],
    ['https://code.claude.com.evil.com/docs', false],
    ['https://example.com/claude', false],
    ['não é url', false],
  ])('%s → %s', (url, expected) => {
    expect(isOfficialDocUrl(url)).toBe(expected);
  });
});

describe('questionBankSchema', () => {
  it('aceita um banco válido', () => {
    expect(questionBankSchema.safeParse(makeBank()).success).toBe(true);
  });

  it('rejeita ids duplicados', () => {
    const bank = makeBank();
    bank.push({ ...bank[0]! });
    const result = questionBankSchema.safeParse(bank);
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => i.message.includes('duplicado'))).toBe(true);
  });

  it('rejeita menos de 20 perguntas por nível', () => {
    expect(questionBankSchema.safeParse(makeBank(19, 10)).success).toBe(false);
  });

  it('exige 40–60% de verdadeiras por nível', () => {
    expect(questionBankSchema.safeParse(makeBank(20, 7)).success).toBe(false);
    expect(questionBankSchema.safeParse(makeBank(20, 13)).success).toBe(false);
    expect(questionBankSchema.safeParse(makeBank(20, 8)).success).toBe(true);
    expect(questionBankSchema.safeParse(makeBank(20, 12)).success).toBe(true);
  });
});

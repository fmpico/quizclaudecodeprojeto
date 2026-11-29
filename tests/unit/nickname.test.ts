import { describe, expect, it } from 'vitest';
import { containsProfanity, validateNickname } from '../../src/domain/nickname';

describe('validateNickname', () => {
  it.each(['Ana', 'João_Dev', 'dev-42', 'Maria Clara', 'Ç ã é ü'])('aceita "%s"', (nick) => {
    expect(validateNickname(nick)).toEqual({ ok: true, value: nick });
  });

  it('remove espaços nas pontas e espaços repetidos', () => {
    expect(validateNickname('  Ana   Paula  ')).toEqual({ ok: true, value: 'Ana Paula' });
  });

  it('aceita acentos decompostos (NFD) e devolve em NFC', () => {
    expect(validateNickname('José')).toEqual({ ok: true, value: 'José' });
  });

  it.each(['', 'ab', '   ab   ', 'a'.repeat(21)])('rejeita tamanho inválido: "%s"', (nick) => {
    const result = validateNickname(nick);
    expect(result.ok).toBe(false);
  });

  it.each(['ana!', '<script>', 'emoji😀', 'a.b.c', 'ação@'])('rejeita caracteres: "%s"', (nick) => {
    expect(validateNickname(nick)).toMatchObject({ ok: false });
  });

  it('rejeita palavrões', () => {
    expect(validateNickname('Porra Dev')).toMatchObject({
      ok: false,
      error: 'Escolha outro apelido.',
    });
  });
});

describe('containsProfanity', () => {
  it.each(['merda', 'MERDA', 'm3rd4', 'caralhooo', 'p_o_r_r_a', 'Fuck-it'])(
    'bloqueia "%s"',
    (n) => {
      expect(containsProfanity(n)).toBe(true);
    },
  );

  it.each(['computador', 'Cuca', 'Paulo', 'pauta', 'Escuta', 'disputa'])(
    'não bloqueia "%s" (falso positivo)',
    (n) => {
      expect(containsProfanity(n)).toBe(false);
    },
  );
});

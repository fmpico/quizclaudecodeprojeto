import { describe, expect, it, vi } from 'vitest';
import type { HistoryEntry } from '../../src/domain/types';
import {
  HISTORY_LIMIT,
  addHistory,
  getHistory,
  getNickname,
  getTheme,
  saveNickname,
  saveTheme,
} from '../../src/services/storage';

const entry = (n: number): HistoryEntry => ({
  date: `2026-11-${String(n).padStart(2, '0')}`,
  level: 'avancado',
  score: n,
  correct: 1,
  questionIds: [`ava-00${n}`],
});

describe('storage', () => {
  it('salva o apelido com o prefixo ccquiz:', () => {
    expect(getNickname()).toBe('');
    saveNickname('Ana');
    expect(localStorage.getItem('ccquiz:nickname')).toBe('Ana');
    expect(getNickname()).toBe('Ana');
  });

  it('tema padrão é system e ignora valores inválidos', () => {
    expect(getTheme()).toBe('system');
    saveTheme('dark');
    expect(getTheme()).toBe('dark');
    localStorage.setItem('ccquiz:theme', 'roxo');
    expect(getTheme()).toBe('system');
  });

  it('guarda o histórico com a partida mais recente primeiro, até 20', () => {
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) addHistory(entry(i));
    const history = getHistory();
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0]?.score).toBe(HISTORY_LIMIT + 5);
  });

  it('ignora histórico corrompido', () => {
    localStorage.setItem('ccquiz:history', '{nao é json');
    expect(getHistory()).toEqual([]);
    localStorage.setItem('ccquiz:history', JSON.stringify([entry(1), { foo: 1 }]));
    expect(getHistory()).toEqual([entry(1)]);
  });

  it('não quebra quando o localStorage lança exceção', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    expect(() => saveNickname('Ana')).not.toThrow();
    spy.mockRestore();
  });
});

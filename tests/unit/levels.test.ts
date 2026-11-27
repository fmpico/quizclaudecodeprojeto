import { describe, expect, it } from 'vitest';
import { formatDuration, resultMessage } from '../../src/domain/levels';

describe('resultMessage', () => {
  it('usa faixas de aproveitamento', () => {
    expect(resultMessage(100)).toBe('Expert em Claude Code!');
    expect(resultMessage(80)).toBe('Expert em Claude Code!');
    expect(resultMessage(79)).toMatch(/Mandou bem/);
    expect(resultMessage(50)).toMatch(/Mandou bem/);
    expect(resultMessage(49)).toMatch(/Bom começo/);
  });
});

describe('formatDuration', () => {
  it('formata em PT-BR', () => {
    expect(formatDuration(45_300)).toBe('45,3 s');
    expect(formatDuration(0)).toBe('0,0 s');
    expect(formatDuration(125_000)).toBe('2 min 05 s');
  });
});

import { LEVELS, type Level, type Question } from '../../src/domain/types';

const PREFIX: Record<Level, string> = { iniciante: 'ini', intermediario: 'int', avancado: 'ava' };

export function makeQuestion(level: Level, n: number, answer: boolean): Question {
  return {
    id: `${PREFIX[level]}-${String(n).padStart(3, '0')}`,
    level,
    topic: 'teste',
    statement: `Afirmação de teste número ${n} do nível ${level}.`,
    answer,
    explanation: 'Explicação de teste com tamanho suficiente para passar no schema.',
    docUrl: 'https://code.claude.com/docs/en/overview',
  };
}

/** Banco com `perLevel` perguntas por nível, das quais `trueCount` verdadeiras. */
export function makeBank(perLevel = 20, trueCount = Math.floor(perLevel / 2)): Question[] {
  return LEVELS.flatMap((level) =>
    Array.from({ length: perLevel }, (_, i) => makeQuestion(level, i + 1, i < trueCount)),
  );
}

/** RNG determinístico (mulberry32). */
export function seededRng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

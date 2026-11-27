import type { Question } from '../domain/types';
import questions from './questions.json';

/** Banco de perguntas. A validade é garantida pelo teste tests/unit/questionBank.test.ts. */
export const questionBank = questions as readonly Question[];

const byId = new Map(questionBank.map((q) => [q.id, q]));

export function questionById(id: string): Question | undefined {
  return byId.get(id);
}

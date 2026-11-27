import { describe, expect, it } from 'vitest';
import {
  currentQuestion,
  initialQuizState,
  quizReducer,
  type QuizAction,
  type QuizState,
} from '../../src/domain/quizReducer';
import { makeQuestion } from './fixtures';

const questions = [
  makeQuestion('avancado', 1, true),
  makeQuestion('iniciante', 1, false),
  makeQuestion('intermediario', 1, true),
];

const run = (actions: QuizAction[], from: QuizState = initialQuizState) =>
  actions.reduce(quizReducer, from);

const start: QuizAction = { type: 'START', level: 'misto', nickname: 'Ana', questions };

describe('quizReducer', () => {
  it('START inicia a partida na primeira pergunta', () => {
    const s = run([start]);
    expect(s.status).toBe('playing');
    expect(s.index).toBe(0);
    expect(s.nickname).toBe('Ana');
    expect(currentQuestion(s)?.id).toBe('ava-001');
  });

  it('ANSWER correta registra pontos e vai para o feedback', () => {
    const s = run([start, { type: 'ANSWER', value: true, timeLeftMs: 20_000 }]);
    expect(s.status).toBe('feedback');
    expect(s.answers).toEqual([
      { questionId: 'ava-001', userAnswer: true, correct: true, timeLeftMs: 20_000, points: 40 },
    ]);
    expect(s.score).toBe(40);
    expect(s.totalTimeMs).toBe(10_000);
  });

  it('ANSWER errada vale 0', () => {
    const s = run([start, { type: 'ANSWER', value: false, timeLeftMs: 25_000 }]);
    expect(s.answers[0]).toMatchObject({ correct: false, points: 0 });
    expect(s.score).toBe(0);
  });

  it('TIMEOUT conta como erro com 30s gastos', () => {
    const s = run([start, { type: 'TIMEOUT' }]);
    expect(s.status).toBe('feedback');
    expect(s.answers[0]).toEqual({
      questionId: 'ava-001',
      userAnswer: null,
      correct: false,
      timeLeftMs: 0,
      points: 0,
    });
    expect(s.totalTimeMs).toBe(30_000);
  });

  it('ignora respostas fora do estado playing (sem registro duplo)', () => {
    const s = run([
      start,
      { type: 'ANSWER', value: true, timeLeftMs: 20_000 },
      { type: 'ANSWER', value: true, timeLeftMs: 19_000 },
      { type: 'TIMEOUT' },
    ]);
    expect(s.answers).toHaveLength(1);
    expect(run([{ type: 'TIMEOUT' }])).toBe(initialQuizState);
  });

  it('NEXT só avança a partir do feedback', () => {
    expect(run([start, { type: 'NEXT' }]).index).toBe(0);
    const s = run([start, { type: 'TIMEOUT' }, { type: 'NEXT' }]);
    expect(s.status).toBe('playing');
    expect(s.index).toBe(1);
  });

  it('termina após a última pergunta', () => {
    const s = run([
      start,
      { type: 'ANSWER', value: true, timeLeftMs: 30_000 },
      { type: 'NEXT' },
      { type: 'ANSWER', value: false, timeLeftMs: 30_000 },
      { type: 'NEXT' },
      { type: 'TIMEOUT' },
      { type: 'NEXT' },
    ]);
    expect(s.status).toBe('finished');
    expect(s.answers).toHaveLength(3);
    expect(s.score).toBe(45 + 15);
    expect(s.totalTimeMs).toBe(30_000);
    expect(currentQuestion(s)).toBeUndefined();
  });

  it('SUBMITTED só registra o envio uma vez e só com a partida terminada', () => {
    const result = { id: 'x', rank: 2 };
    expect(run([start, { type: 'SUBMITTED', result }]).submitted).toBeNull();
    const finished = run([
      start,
      ...[0, 1, 2].flatMap((): QuizAction[] => [{ type: 'TIMEOUT' }, { type: 'NEXT' }]),
    ]);
    expect(finished.status).toBe('finished');
    const s = run(
      [
        { type: 'SUBMITTED', result },
        { type: 'SUBMITTED', result: { id: 'y', rank: 1 } },
      ],
      finished,
    );
    expect(s.submitted).toEqual(result);
    expect(run([start], s).submitted).toBeNull();
  });

  it('RESTART volta ao estado inicial', () => {
    expect(run([start, { type: 'TIMEOUT' }, { type: 'RESTART' }])).toEqual(initialQuizState);
  });

  it('START sem perguntas é ignorado', () => {
    expect(run([{ ...start, questions: [] }])).toBe(initialQuizState);
  });
});

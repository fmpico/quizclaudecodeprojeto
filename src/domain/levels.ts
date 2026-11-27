import type { AnswerRecord, GameLevel } from './types';

export function feedbackTitle(answer: AnswerRecord): string {
  if (answer.userAnswer === null) return 'Tempo esgotado';
  return answer.correct ? 'Você acertou!' : 'Você errou';
}

export function answerLabel(value: boolean | null): string {
  if (value === null) return 'Sem resposta (tempo esgotado)';
  return value ? 'Verdadeiro' : 'Falso';
}

export const LEVEL_INFO: Record<GameLevel, { label: string; description: string }> = {
  iniciante: {
    label: 'Iniciante',
    description: 'O que é o Claude Code, onde roda, planos e segurança. Não precisa programar.',
  },
  intermediario: {
    label: 'Intermediário',
    description: 'Uso diário: comandos /, CLAUDE.md, permissões, plan mode e MCP.',
  },
  avancado: {
    label: 'Avançado',
    description: 'Hooks, subagents, skills, settings, modo headless e GitHub Actions.',
  },
  misto: {
    label: 'Misto',
    description: '4 perguntas de iniciante, 3 de intermediário e 3 de avançado.',
  },
};

export function resultMessage(percent: number): string {
  if (percent >= 80) return 'Expert em Claude Code!';
  if (percent >= 50) return 'Mandou bem! Continue praticando.';
  return 'Bom começo! Revise as explicações e tente de novo.';
}

/** Formata uma duração em PT-BR: "45,3 s" ou "2 min 05 s". */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, ms) / 1000;
  if (totalSeconds < 60) return `${totalSeconds.toFixed(1).replace('.', ',')} s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes} min ${String(seconds).padStart(2, '0')} s`;
}

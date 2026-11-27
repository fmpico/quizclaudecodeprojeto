import { z } from 'zod';
import { LEVELS, type Level, type Question } from './types';

/** Domínios oficiais aceitos para `docUrl`. */
export const OFFICIAL_DOC_HOSTS: readonly string[] = [
  'code.claude.com',
  'docs.claude.com',
  'docs.anthropic.com',
  'support.claude.com',
  'support.anthropic.com',
  'www.anthropic.com',
  'anthropic.com',
  'claude.com',
  'www.claude.com',
];

const ID_PREFIX: Record<Level, string> = {
  iniciante: 'ini',
  intermediario: 'int',
  avancado: 'ava',
};

export const MIN_PER_LEVEL = 20;
export const TRUE_RATIO_RANGE = [0.4, 0.6] as const;

export function isOfficialDocUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && OFFICIAL_DOC_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

export const questionSchema = z
  .strictObject({
    id: z.string().regex(/^(ini|int|ava)-\d{3}$/, 'id deve seguir o formato ini-001'),
    level: z.enum(LEVELS),
    topic: z.string().trim().min(1),
    statement: z.string().trim().min(10).max(300),
    answer: z.boolean(),
    explanation: z.string().trim().min(30).max(700),
    docUrl: z.string().refine(isOfficialDocUrl, 'docUrl deve ser https em domínio oficial'),
  })
  .refine((q) => q.id.startsWith(`${ID_PREFIX[q.level]}-`), {
    message: 'prefixo do id não corresponde ao nível',
    path: ['id'],
  }) satisfies z.ZodType<Question>;

export const questionBankSchema = z.array(questionSchema).superRefine((bank, ctx) => {
  const seen = new Set<string>();
  bank.forEach((q, i) => {
    if (seen.has(q.id)) {
      ctx.addIssue({ code: 'custom', message: `id duplicado: ${q.id}`, path: [i, 'id'] });
    }
    seen.add(q.id);
  });

  for (const level of LEVELS) {
    const ofLevel = bank.filter((q) => q.level === level);
    if (ofLevel.length < MIN_PER_LEVEL) {
      ctx.addIssue({
        code: 'custom',
        message: `nível ${level} tem ${ofLevel.length} perguntas (mínimo ${MIN_PER_LEVEL})`,
      });
      continue;
    }
    const ratio = ofLevel.filter((q) => q.answer).length / ofLevel.length;
    if (ratio < TRUE_RATIO_RANGE[0] || ratio > TRUE_RATIO_RANGE[1]) {
      ctx.addIssue({
        code: 'custom',
        message: `nível ${level} tem ${Math.round(ratio * 100)}% verdadeiras (esperado 40–60%)`,
      });
    }
  }
});

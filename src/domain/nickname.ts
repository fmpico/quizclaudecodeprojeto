export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;

/** Letras ASCII, dígitos, espaço, _ e -, mais letras acentuadas do Latin-1. */
const ALLOWED = /^[A-Za-z0-9 _\-À-ÖØ-öø-ÿ]+$/;

/**
 * Palavras bloqueadas (comparação por token normalizado, para evitar falsos positivos como
 * "computador"). A mesma lista está em `nickname_is_blocked` (supabase/migrations/001_scores.sql);
 * tests/unit/sqlSync.test.ts garante que as duas fiquem iguais.
 */
export const BLOCKED_WORDS: ReadonlySet<string> = new Set([
  'porra',
  'merda',
  'puta',
  'puto',
  'buceta',
  'foder',
  'fodase',
  'viado',
  'cuzao',
  'piroca',
  'cu',
  'pau',
  'cacete',
  'bosta',
  'fdp',
  'pqp',
  'vsf',
  'fuck',
  'shit',
  'bitch',
  'nazi',
  'hitler',
]);
/** Prefixos bloqueados (cobrem variações como "caralhoo", "arrombada"). */
export const BLOCKED_PREFIXES: readonly string[] = [
  'caralh',
  'arromb',
  'fuck',
  'putinh',
  'vagabund',
];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[013457]/g, (d) => LEET[d] ?? d);
}

export function containsProfanity(nickname: string): boolean {
  const normalized = normalize(nickname);
  const tokens = normalized.split(/[\s_-]+/).filter(Boolean);
  const candidates = [...tokens, tokens.join('')];
  return candidates.some(
    (t) => BLOCKED_WORDS.has(t) || BLOCKED_PREFIXES.some((p) => t.startsWith(p)),
  );
}

export type NicknameResult = { ok: true; value: string } | { ok: false; error: string };

export function validateNickname(raw: string): NicknameResult {
  // NFC: acentos colados em forma decomposta (ex.: "e" + U+0301) viram o caractere único "é".
  const value = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (value.length < NICKNAME_MIN || value.length > NICKNAME_MAX) {
    return {
      ok: false,
      error: `O apelido deve ter entre ${NICKNAME_MIN} e ${NICKNAME_MAX} caracteres.`,
    };
  }
  if (!ALLOWED.test(value)) {
    return { ok: false, error: 'Use apenas letras, números, espaço, _ ou -.' };
  }
  if (containsProfanity(value)) {
    return { ok: false, error: 'Escolha outro apelido.' };
  }
  return { ok: true, value };
}

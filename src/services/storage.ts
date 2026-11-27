import { GAME_LEVELS, type GameLevel, type HistoryEntry } from '../domain/types';

const PREFIX = 'ccquiz:';
const KEYS = {
  nickname: `${PREFIX}nickname`,
  theme: `${PREFIX}theme`,
  history: `${PREFIX}history`,
} as const;

export const HISTORY_LIMIT = 20;

export type Theme = 'light' | 'dark' | 'system';
const THEMES: readonly Theme[] = ['light', 'dark', 'system'];

/** localStorage pode lançar exceção (modo privado, cota, bloqueio): nunca deixa o app quebrar. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignora: persistência é best effort
  }
}

export function getNickname(): string {
  return read(KEYS.nickname) ?? '';
}

export function saveNickname(nickname: string): void {
  write(KEYS.nickname, nickname);
}

export function getTheme(): Theme {
  const value = read(KEYS.theme);
  return THEMES.includes(value as Theme) ? (value as Theme) : 'system';
}

export function saveTheme(theme: Theme): void {
  write(KEYS.theme, theme);
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.date === 'string' &&
    GAME_LEVELS.includes(v.level as GameLevel) &&
    typeof v.score === 'number' &&
    typeof v.correct === 'number' &&
    Array.isArray(v.questionIds) &&
    v.questionIds.every((id) => typeof id === 'string')
  );
}

/** Histórico com a partida mais recente primeiro. */
export function getHistory(): HistoryEntry[] {
  try {
    const parsed: unknown = JSON.parse(read(KEYS.history) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isHistoryEntry) : [];
  } catch {
    return [];
  }
}

export function addHistory(entry: HistoryEntry): void {
  write(KEYS.history, JSON.stringify([entry, ...getHistory()].slice(0, HISTORY_LIMIT)));
}

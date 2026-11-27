import { useEffect, useRef } from 'react';

const TEXT_INPUTS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
/** Elementos que já tratam Enter nativamente (evita ação dupla). */
const NATIVE_ENTER = new Set(['BUTTON', 'A', 'SUMMARY']);

/**
 * Atalhos globais. Chaves de uma letra são comparadas em minúsculas ("v", "f");
 * as demais pelo nome de `KeyboardEvent.key` ("Enter", "ArrowLeft").
 */
export function useKeyboardShortcuts(handlers: Record<string, () => void>) {
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.isContentEditable || TEXT_INPUTS.has(target.tagName))) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key === 'Enter' && target && NATIVE_ENTER.has(target.tagName)) return;
      const handler = handlersRef.current[key];
      if (handler) {
        event.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

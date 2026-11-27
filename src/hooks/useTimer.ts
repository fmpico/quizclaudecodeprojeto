import { useCallback, useEffect, useRef, useState } from 'react';

const TICK_MS = 100;

/**
 * Contagem regressiva baseada em prazo (deadline), não em contagem de ticks: o tempo continua
 * correndo com a aba oculta (PRD §5.3). Começa quando `active` fica true e para quando fica false.
 * Monte um componente por pergunta (key) para reiniciar o timer.
 */
export function useTimer({
  active,
  durationMs,
  onExpire,
}: {
  active: boolean;
  durationMs: number;
  onExpire: () => void;
}) {
  const [timeLeftMs, setTimeLeftMs] = useState(durationMs);
  const deadlineRef = useRef<number | null>(null);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  useEffect(() => {
    if (!active) return;
    const deadline = Date.now() + durationMs;
    deadlineRef.current = deadline;
    const id = setInterval(() => {
      const left = Math.max(0, deadline - Date.now());
      setTimeLeftMs(left);
      if (left === 0) {
        clearInterval(id);
        onExpireRef.current();
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [active, durationMs]);

  /** Tempo restante exato no momento da chamada (use ao registrar a resposta). */
  const getTimeLeft = useCallback(
    () =>
      deadlineRef.current === null ? durationMs : Math.max(0, deadlineRef.current - Date.now()),
    [durationMs],
  );

  return { timeLeftMs, getTimeLeft };
}

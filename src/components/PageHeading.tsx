import { useEffect, useRef, type ReactNode } from 'react';

/** h1 que recebe o foco ao montar, para leitores de tela anunciarem a troca de página. */
export function PageHeading({ children, focus = true }: { children: ReactNode; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <h1 ref={ref} tabIndex={-1} className="text-3xl font-bold tracking-tight">
      {children}
    </h1>
  );
}

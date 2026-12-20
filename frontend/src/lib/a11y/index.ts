import { useEffect, useRef } from 'react';

/** Announce text to assistive tech via the shared live region (rendered in the layout). */
export function useFocusOnMount<T extends HTMLElement>(active = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (active) ref.current?.focus();
  }, [active]);
  return ref;
}

export function stepTitle(base: string, step?: string): string {
  return step ? `${step} · ${base}` : base;
}

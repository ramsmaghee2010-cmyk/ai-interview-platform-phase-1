'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/client';

interface Settled<T> {
  stamp: string;
  data: T | null;
  error: string | null;
}

/**
 * Load a resource whenever `key` changes (null = idle). Loading is derived (no result for the
 * current key yet), so state is only ever set from promise callbacks. `load` receives an
 * AbortSignal that fires when the key changes or the component unmounts.
 */
export function useAsyncResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  key: string | null,
  fallbackError = 'Something went wrong. Please try again.',
) {
  const [tick, setTick] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (key === null) return;
    const stamp = `${key}#${tick}`;
    const controller = new AbortController();
    loadRef
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSettled({ stamp, data, error: null });
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ stamp, data: null, error: e instanceof ApiError ? e.message : fallbackError });
      });
    return () => controller.abort();
  }, [key, tick, fallbackError]);

  const retry = useCallback(() => setTick((t) => t + 1), []);
  const current = key !== null && settled?.stamp === `${key}#${tick}` ? settled : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: key !== null && current === null,
    idle: key === null,
    retry,
  };
}

export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('aborted', 'AbortError'));
    });
  });
}

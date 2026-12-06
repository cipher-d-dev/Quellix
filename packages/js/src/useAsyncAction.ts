import { useCallback, useRef, useState } from "react";

/**
 * Loading + error state for a hook's async actions. `run` rethrows, so
 * callers can await an action and catch failures themselves too.
 */
export function useAsyncAction() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(0);

  const run = useCallback(
    async <T,>(action: () => Promise<T>, fallbackMessage: string): Promise<T> => {
      pending.current += 1;
      setError(null);
      setIsLoading(true);
      try {
        return await action();
      } catch (err) {
        setError(err instanceof Error ? err.message : fallbackMessage);
        throw err;
      } finally {
        pending.current -= 1;
        if (pending.current === 0) setIsLoading(false);
      }
    },
    [],
  );

  return { isLoading, error, run };
}

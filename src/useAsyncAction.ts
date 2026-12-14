import { useCallback, useState } from "react";
import { errorMessage } from "./errorMessage";

/**
 * Runs a call to the backend from a button or form: `busy` while it runs,
 * and `error` holding the message it was rejected with, if any.
 */
export function useAsyncAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (action: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { error, busy, run, clearError };
}

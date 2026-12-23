import { useCallback, useEffect, useState } from 'react';
import { assetUrl } from '../lib/map';

interface JsonState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/**
 * Loads a bundled JSON payload from public/ using the site's base path.
 * `relativePath` is relative to public/ (for example "data/fefw.json").
 */
export function useJson<T>(relativePath: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<JsonState<T>>({
    data: null,
    error: null,
    loading: Boolean(relativePath),
  });

  useEffect(() => {
    if (!relativePath) return;
    const controller = new AbortController();
    setState((prev) => ({ data: prev.data, error: null, loading: true }));
    fetch(assetUrl(relativePath), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
        return response.json() as Promise<T>;
      })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setState({ data: null, error: error instanceof Error ? error.message : 'Unknown error', loading: false });
      });
    return () => controller.abort();
  }, [relativePath, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, reload };
}

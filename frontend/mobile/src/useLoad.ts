import { useCallback, useEffect, useRef, useState } from 'react';

interface LoadState<T> {
  data: T | null;
  error: string | null;
  loading: boolean; // first load, nothing to show yet
  refreshing: boolean; // pull-to-refresh
}

/** Runs an async loader on mount and exposes retry / pull-to-refresh. */
export function useLoad<T>(loader: () => Promise<T>) {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const [state, setState] = useState<LoadState<T>>({
    data: null,
    error: null,
    loading: true,
    refreshing: false,
  });

  const load = useCallback(async (refreshing: boolean) => {
    setState((s) => ({ ...s, error: null, loading: !refreshing && s.data === null, refreshing }));
    try {
      const data = await loaderRef.current();
      setState({ data, error: null, loading: false, refreshing: false });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Something went wrong. Please try again.';
      setState((s) => ({ ...s, error: message, loading: false, refreshing: false }));
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  return {
    ...state,
    reload: () => load(false),
    refresh: () => load(true),
  };
}
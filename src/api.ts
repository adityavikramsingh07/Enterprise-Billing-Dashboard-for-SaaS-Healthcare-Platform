import { useCallback, useEffect, useState } from 'react';

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('The server does not answer. Is "npm run dev" still running?');
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // An answer that is not JSON comes from the development proxy when the API is down.
  }
  if (!response.ok) {
    const message = (data as { error?: string } | null)?.error;
    throw new Error(message ?? 'The server does not answer. Is "npm run dev" still running?');
  }
  return data as T;
}

/** Loads data for a page. `reload` fetches it again after a change. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    request<T>('GET', path).then(
      (data) => active && setState({ path, data }),
      (error: Error) => active && setState((old) => ({ ...old, path, error: error.message })),
    );
    return () => {
      active = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: state.data, error: state.error, reload };
}

export interface SafeJsonResult<T = unknown> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage: string | null;
  rawText: string;
}

export async function safeReadJson<T = unknown>(res: Response): Promise<{
  data: T | null;
  rawText: string;
}> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return { data: null, rawText: '' };
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    return { data: null, rawText };
  }

  try {
    return { data: JSON.parse(trimmed) as T, rawText };
  } catch {
    return { data: null, rawText };
  }
}

export async function safeFetchJson<T = unknown>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<SafeJsonResult<T>> {
  try {
    const headers = new Headers(init?.headers);
    if (!headers.has('X-Requested-With')) {
      headers.set('X-Requested-With', 'FinPulse');
    }
    const res = await fetch(input, {
      credentials: 'include',
      ...init,
      headers,
    });

    const { data, rawText } = await safeReadJson<T & { error?: string }>(res);
    const errFromBody =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : null;

    if (!res.ok) {
      const fallbackMsg =
        errFromBody ||
        (rawText && !rawText.trim().startsWith('<')
          ? rawText.slice(0, 180)
          : `Server returned status ${res.status}. Please try again.`);
      return {
        ok: false,
        status: res.status,
        data,
        errorMessage: fallbackMsg,
        rawText,
      };
    }

    if (!data) {
      return {
        ok: false,
        status: res.status,
        data: null,
        errorMessage: 'Unexpected empty or non-JSON response from server.',
        rawText,
      };
    }

    return {
      ok: true,
      status: res.status,
      data,
      errorMessage: null,
      rawText,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      errorMessage:
        err instanceof Error && !/expected pattern/i.test(err.message)
          ? err.message
          : 'Network request failed. Please verify connection and try again.',
      rawText: '',
    };
  }
}

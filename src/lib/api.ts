let inMemoryToken = '';

export function setAuthToken(token: string): void {
  inMemoryToken = token;
}
export function getAuthToken(): string {
  return inMemoryToken;
}
export function clearAuthToken(): void {
  inMemoryToken = '';
}

function apiHeaders(url: string, options: RequestInit = {}): Headers {
  const target = new URL(url, window.location.origin);
  if (target.origin !== window.location.origin) {
    throw new Error('Cross-origin API requests are not allowed.');
  }
  const headers = new Headers(options.headers);
  if (inMemoryToken) headers.set('Authorization', `Bearer ${inMemoryToken}`);
  return headers;
}

export async function apiRequest<T = Record<string, unknown>>(
  url: string, options: RequestInit = {}
): Promise<T> {
  const headers = apiHeaders(url, options);
  headers.set('Accept', 'application/json');
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...options, headers, redirect: 'error', cache: 'no-store' });
  const contentType = res.headers.get('content-type') || '';
  if (!/\bapplication\/(?:json|[\w.+-]+\+json)\b/i.test(contentType)) {
    throw new Error(`Expected JSON from ${url}, received ${contentType || 'unknown content type'} (HTTP ${res.status}). Check API router registration.`);
  }
  let data: unknown;
  try { data = await res.json(); }
  catch { throw new Error(`Invalid JSON response from ${url} (HTTP ${res.status}).`); }
  if (!res.ok) {
    const detail = data && typeof data === 'object' && 'error' in data ? data.error : undefined;
    throw new Error(typeof detail === 'string' && detail ? detail : `Request failed (${res.status}): ${url}`);
  }
  if (data === null || typeof data !== 'object') {
    throw new Error(`Unexpected JSON response from ${url}.`);
  }
  return data as T;
}

export async function downloadAuthorizedFile(url: string, filename: string): Promise<void> {
  const res = await fetch(url, { headers: apiHeaders(url), redirect: 'error', cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to download report (HTTP ${res.status}).`);
  const contentType = res.headers.get('content-type') || '';
  if (/text\/html|application\/(?:json|[\w.+-]+\+json)/i.test(contentType)) {
    throw new Error('The server returned an API response instead of a downloadable file.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  try {
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}
const API_BASE = (import.meta as any)?.env?.VITE_API_BASE || '';

function withBase(input: RequestInfo | URL): RequestInfo | URL {
  if (typeof input === 'string') {
    if (/^https?:\/\//i.test(input)) return input;
    if (input.startsWith('/')) return `${API_BASE}${input}`;
  }
  return input;
}

export async function api<T = any>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const url = withBase(input);
  const res = await fetch(url as any, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
  return res.json();
}

export async function uploadFile<T = any>(url: string, file: File): Promise<T> {
  const fd = new FormData();
  fd.append('file', file);
  const target = withBase(url) as string;
  const res = await fetch(target, { method: 'POST', credentials: 'include', body: fd });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
  return res.json();
}

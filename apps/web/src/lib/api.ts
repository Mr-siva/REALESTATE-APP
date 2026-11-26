import { createApiClient, type TokenStore } from '@srinivasa/shared';

const KEY = 'srinivasa.tokens';

function read(): { accessToken: string; refreshToken: string } | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
export function onTokensChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const tokenStore: TokenStore = {
  getAccess: () => read()?.accessToken ?? null,
  getRefresh: () => read()?.refreshToken ?? null,
  set: (t) => {
    try {
      if (t) localStorage.setItem(KEY, JSON.stringify({ accessToken: t.accessToken, refreshToken: t.refreshToken }));
      else localStorage.removeItem(KEY);
    } catch {
      /* storage unavailable (private mode) */
    }
    listeners.forEach((l) => l());
  },
};

export const API_BASE = import.meta.env.VITE_API_URL ?? '';

export const api = createApiClient(API_BASE, tokenStore);

/** Download a protected file (PDF/CSV/resume) using the bearer token. */
export async function downloadFile(path: string, fallbackName: string) {
  const res = await api.raw(path);
  const blob = await res.blob();
  const cd = res.headers.get('content-disposition') ?? '';
  const name = /filename="?([^"]+)"?/.exec(cd)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import * as SecureStore from 'expo-secure-store';
import { createApiClient, type TokenStore } from '@srinivasa/shared';

const KEY = 'srinivasa.tokens';
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000';

type Tokens = { accessToken: string; refreshToken: string } | null;
let cache: Tokens = null;
const listeners = new Set<() => void>();

export function onTokensChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Tokens live in the OS keystore (expo-secure-store); an in-memory copy serves sync reads. */
export const tokenStore: TokenStore = {
  getAccess: () => cache?.accessToken ?? null,
  getRefresh: () => cache?.refreshToken ?? null,
  set: (t) => {
    cache = t ? { accessToken: t.accessToken, refreshToken: t.refreshToken } : null;
    const write = cache ? SecureStore.setItemAsync(KEY, JSON.stringify(cache)) : SecureStore.deleteItemAsync(KEY);
    write.catch(() => undefined);
    listeners.forEach((l) => l());
  },
};

export async function loadTokens() {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    cache = raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    cache = null;
  }
}

export const api = createApiClient(API_URL, tokenStore);

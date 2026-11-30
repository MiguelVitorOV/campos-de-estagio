import { env } from '../config/env.js';
import { ApiError, createApiClient } from './http.js';

export const SESSION_STORAGE_KEY = 'faminas_estagio_session';

export const api = createApiClient(env.apiBaseUrl);

const unauthorizedListeners = new Set();

export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function loadStoredSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session) {
  if (!session) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export async function authApi(path, options = {}) {
  const session = loadStoredSession();
  const headers = new Headers(options.headers);
  if (session?.token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${session.token}`);
  }

  try {
    return await api(path, { ...options, headers });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      saveStoredSession(null);
      unauthorizedListeners.forEach((listener) => listener());
    }
    throw error;
  }
}

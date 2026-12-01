const DEFAULT_API_BASE_URL = 'https://api-lnf.vercel.app';

export function getApiBaseUrl(): string {
  const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const globalProc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const raw =
    viteEnv?.VITE_API_BASE_URL ??
    globalProc?.env?.VITE_API_BASE_URL ??
    DEFAULT_API_BASE_URL;
  return raw.replace(/\/+$/, '');
}

export function getWsBaseUrl(): string | null {
  const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const globalProc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const raw = viteEnv?.VITE_WS_URL ?? globalProc?.env?.VITE_WS_URL;
  if (!raw || !raw.trim()) {
    return null;
  }
  return raw.trim().replace(/\/+$/, '');
}

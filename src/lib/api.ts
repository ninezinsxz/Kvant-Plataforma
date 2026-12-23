import { isNativeApp, isStandaloneShell } from "./runtime";
import { isLocalModeFlag, localApi, persistLocalModeFlag, startLocalEngineLoop } from "./local-api";

const KEY = "kvant_api_url";

let backendReady: Promise<"local" | "remote"> | null = null;
let resolvedMode: "local" | "remote" | null = null;

export function getApiBase(): string {
  return (localStorage.getItem(KEY) || "").replace(/\/$/, "");
}

export function setApiBase(url: string): void {
  const clean = url.trim().replace(/\/$/, "");
  if (clean) localStorage.setItem(KEY, clean);
  else localStorage.removeItem(KEY);
  backendReady = null;
  resolvedMode = null;
}

export function getBackendMode(): "local" | "remote" | null {
  return resolvedMode;
}

async function probeRemote(): Promise<boolean> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(`${getApiBase()}/api/health`, { signal: controller.signal });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    return Boolean(data?.ok);
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function resolveBackend(): Promise<"local" | "remote"> {
  if (resolvedMode) return resolvedMode;
  if (!backendReady) {
    backendReady = (async () => {
      const remoteUrl = getApiBase();
      if (remoteUrl) {
        const ok = await probeRemote();
        resolvedMode = ok ? "remote" : "local";
      } else if (isNativeApp() || isStandaloneShell()) {
        resolvedMode = "local";
      } else {
        const ok = await probeRemote();
        resolvedMode = ok ? "remote" : "local";
      }
      persistLocalModeFlag(resolvedMode === "local");
      if (resolvedMode === "local") startLocalEngineLoop();
      return resolvedMode;
    })();
  }
  return backendReady;
}

export function usingLocalBackend(): boolean {
  return resolvedMode === "local" || isLocalModeFlag();
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const mode = await resolveBackend();
  if (mode === "local") return localApi<T>(path, options);

  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || "Não foi possível concluir a operação");
  }
  return data as T;
}

export function eventsUrl(): string {
  return `${getApiBase()}/api/events`;
}

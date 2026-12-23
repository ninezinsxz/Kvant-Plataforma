const KEY = "kvant_api_url";

export function getApiBase(): string {
  return (localStorage.getItem(KEY) || "").replace(/\/$/, "");
}

export function setApiBase(url: string): void {
  const clean = url.trim().replace(/\/$/, "");
  if (clean) localStorage.setItem(KEY, clean);
  else localStorage.removeItem(KEY);
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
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

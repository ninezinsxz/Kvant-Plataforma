import type { AuthSession, UserAccount } from "../types";
import { api } from "./api";
import { localSessionUser } from "./local-api";

const KEY = "kvant_session";

export function readSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function writeSession(session: AuthSession | null): void {
  if (!session) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify(session));
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<AuthSession> {
  const session = await api<AuthSession>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  writeSession(session);
  return session;
}

export async function loginAccount(input: { email: string; password: string }): Promise<AuthSession> {
  const session = await api<AuthSession>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  writeSession(session);
  return session;
}

export async function logoutAccount(): Promise<void> {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch {
    /* local logout still proceeds */
  }
  writeSession(null);
}

export function currentUser(): UserAccount | null {
  return readSession()?.user ?? localSessionUser();
}

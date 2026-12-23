import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, eventsUrl, getApiBase, resolveBackend, usingLocalBackend } from "../lib/api";
import { onLocalEvent } from "../lib/events";
import { bootNativeShell } from "../lib/native-boot";
import { playSaleSound, unlockAudio } from "../lib/sound";
import { requestNativePermission, sendNativeNotification } from "../lib/notify";
import { currentUser, logoutAccount, readSession } from "../lib/session";
import type { NotificationItem, Sale, UserAccount } from "../types";

type Toast = { id: string; title: string; body: string; tone: "ok" | "pix" };

type Store = {
  tick: number;
  connected: boolean;
  soundOn: boolean;
  setSoundOn: (value: boolean) => void;
  unread: number;
  notifications: NotificationItem[];
  toasts: Toast[];
  refreshNotifications: () => Promise<void>;
  markRead: () => Promise<void>;
  apiBase: string;
  user: UserAccount | null;
  setUser: (user: UserAccount | null) => void;
  logout: () => Promise<void>;
  hideValues: boolean;
  setHideValues: (value: boolean) => void;
  ready: boolean;
};

const Ctx = createContext<Store | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [tick, setTick] = useState(0);
  const [connected, setConnected] = useState(false);
  const [soundOn, setSoundOnState] = useState(() => localStorage.getItem("kvant_sound") !== "0");
  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [user, setUser] = useState<UserAccount | null>(() => readSession()?.user ?? currentUser());
  const [hideValues, setHideValuesState] = useState(() => localStorage.getItem("kvant_hide_values") === "1");
  const [ready, setReady] = useState(false);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  const setSoundOn = (value: boolean) => {
    setSoundOnState(value);
    localStorage.setItem("kvant_sound", value ? "1" : "0");
    if (value) void unlockAudio();
  };

  const setHideValues = (value: boolean) => {
    setHideValuesState(value);
    localStorage.setItem("kvant_hide_values", value ? "1" : "0");
  };

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await api<{ unread: number; items: NotificationItem[] }>("/api/notifications");
      setUnread(data.unread);
      setNotifications(data.items);
    } catch {
      /* offline */
    }
  }, []);

  const markRead = useCallback(async () => {
    await api("/api/notifications/read", { method: "POST" });
    await refreshNotifications();
  }, [refreshNotifications]);

  const pushToast = useCallback((title: string, body: string, tone: Toast["tone"]) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, body, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  const handleNote = useCallback(
    (note: NotificationItem) => {
      const tone = note.type === "pix.generated" ? "pix" : "ok";
      pushToast(note.title, note.body, tone);
      if (soundRef.current) playSaleSound(tone === "pix" ? "pix" : "approved");
      void sendNativeNotification(note.title, note.body);
    },
    [pushToast],
  );

  useEffect(() => {
    void bootNativeShell();
    void resolveBackend().then(() => {
      setReady(true);
      setConnected(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    void refreshNotifications();
    void requestNativePermission();
  }, [refreshNotifications, tick, ready]);

  useEffect(() => {
    if (!ready) return;
    if (usingLocalBackend()) {
      setConnected(true);
      return onLocalEvent((event, data) => {
        setTick((n) => n + 1);
        if (event === "notification") handleNote(data as NotificationItem);
      });
    }

    let source: EventSource | null = null;
    let closed = false;
    let retry: number | undefined;

    const connect = () => {
      if (closed) return;
      source = new EventSource(eventsUrl());
      source.onopen = () => setConnected(true);
      source.onerror = () => {
        setConnected(false);
        source?.close();
        retry = window.setTimeout(connect, 1800);
      };
      const bump = () => setTick((n) => n + 1);
      source.addEventListener("sale", bump);
      source.addEventListener("engine", bump);
      source.addEventListener("notification", (event) => {
        bump();
        try {
          handleNote(JSON.parse((event as MessageEvent).data) as NotificationItem);
        } catch {
          /* ignore */
        }
      });
    };

    connect();
    return () => {
      closed = true;
      source?.close();
      if (retry) window.clearTimeout(retry);
    };
  }, [handleNote, ready]);

  const logout = useCallback(async () => {
    await logoutAccount();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      tick,
      connected,
      soundOn,
      setSoundOn,
      unread,
      notifications,
      toasts,
      refreshNotifications,
      markRead,
      apiBase: getApiBase(),
      user,
      setUser,
      logout,
      hideValues,
      setHideValues,
      ready,
    }),
    [tick, connected, soundOn, unread, notifications, toasts, refreshNotifications, markRead, user, logout, hideValues, ready],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 z-[80] flex w-[min(92vw,360px)] flex-col gap-2 safe-toast">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="toast-enter pointer-events-auto glass flex items-start gap-3 rounded-2xl p-3"
          >
            <img src="./logo.svg" alt="Kvant" className="h-10 w-10 rounded-xl" />
            <div>
              <p className="text-sm font-semibold">{toast.title}</p>
              <p className="text-xs text-[var(--muted)]">{toast.body}</p>
            </div>
            <span
              className={`ml-auto mt-1 h-2 w-2 rounded-full ${toast.tone === "pix" ? "bg-cyan-300" : "bg-emerald-400"}`}
            />
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("AppProvider ausente");
  return ctx;
}

export type { Sale };

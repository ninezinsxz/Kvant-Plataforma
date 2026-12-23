import type { ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/store";

const NAV = [
  { to: "/", label: "Dashboard", icon: "◈" },
  { to: "/auto-vendas", label: "Auto-Vendas", icon: "⚡" },
  { to: "/produtos", label: "Produtos", icon: "▣" },
  { to: "/vendas", label: "Vendas", icon: "☰" },
  { to: "/clientes", label: "Clientes", icon: "☺" },
  { to: "/financeiro", label: "Financeiro", icon: "R$" },
  { to: "/integracoes", label: "Integrações", icon: "⌘" },
  { to: "/configuracoes", label: "Ajustes", icon: "⚙" },
];

export function Layout({ children }: { children: ReactNode }) {
  const { connected, unread, soundOn, setSoundOn } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-white/5 bg-black/20 p-5 lg:flex lg:flex-col">
        <div className="mb-8 flex items-center gap-3">
          <img src="/logo.svg" alt="Kvant" className="h-11 w-11" />
          <div>
            <p className="text-lg font-semibold tracking-tight">Kvant</p>
            <p className="text-xs text-zinc-500">Vendas em tempo real</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition ${
                  isActive ? "bg-emerald-400/10 text-emerald-300" : "text-zinc-400 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <span className="w-6 text-center text-xs">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-4 rounded-2xl border border-white/5 bg-white/5 p-3 text-xs text-zinc-400">
          <div className="mb-1 flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${connected ? "live-dot" : "bg-zinc-600"}`} />
            {connected ? "Sincronizado ao vivo" : "Reconectando..."}
          </div>
          Plataforma em Real (R$)
        </div>
      </aside>

      <div className="flex min-h-screen flex-col pb-24 lg:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-[#07090c]/80 px-4 py-3 backdrop-blur-xl lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <img src="/logo.svg" alt="Kvant" className="h-9 w-9" />
            <span className="font-semibold">Kvant</span>
          </div>
          <div className="hidden text-sm text-zinc-400 lg:block">
            {NAV.find((n) => (n.to === "/" ? location.pathname === "/" : location.pathname.startsWith(n.to)))?.label ??
              "Kvant"}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSoundOn(!soundOn)}
              className="whitespace-nowrap rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs"
            >
              <span className="lg:hidden">{soundOn ? "Som" : "Mudo"}</span>
              <span className="hidden lg:inline">{soundOn ? "Som ligado" : "Som mudo"}</span>
            </button>
            <button
              onClick={() => navigate("/auto-vendas")}
              className="whitespace-nowrap rounded-2xl bg-emerald-400 px-3 py-2 text-xs font-semibold text-zinc-950"
            >
              <span className="lg:hidden">Auto</span>
              <span className="hidden lg:inline">Auto-Vendas</span>
            </button>
            <button
              onClick={() => navigate("/notificacoes")}
              className="relative rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm"
            >
              🔔
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-emerald-400 px-1.5 text-[10px] font-bold text-zinc-950">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </button>
          </div>
        </header>
        <main className="flex-1 px-4 py-5 lg:px-8 lg:py-7">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-white/10 bg-[#0b1016]/95 px-2 py-2 backdrop-blur-xl lg:hidden">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `flex min-w-[72px] flex-col items-center gap-1 rounded-2xl px-2 py-1 text-[11px] ${isActive ? "text-emerald-300" : "text-zinc-500"}`
            }
          >
            <span>{item.icon}</span>
            <span className="whitespace-nowrap">{item.to === "/auto-vendas" ? "Auto" : item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

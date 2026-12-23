import { useEffect, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/store";
import { assetUrl } from "../lib/runtime";
import {
  IconBell,
  IconFinance,
  IconHome,
  IconPlug,
  IconProducts,
  IconSales,
  IconSettings,
  IconShield,
} from "./Icons";

const DESKTOP_NAV = [
  { to: "/", label: "Dashboard", icon: IconHome },
  { to: "/vendas", label: "Vendas", icon: IconSales },
  { to: "/produtos", label: "Produtos", icon: IconProducts },
  { to: "/financeiro", label: "Financeiro", icon: IconFinance },
  { to: "/integracoes", label: "Integrações", icon: IconPlug },
  { to: "/configuracoes", label: "Ajustes", icon: IconSettings },
];

const MOBILE_NAV = [
  { to: "/", label: "Início", icon: IconHome },
  { to: "/vendas", label: "Vendas", icon: IconSales },
  { to: "/produtos", label: "Produtos", icon: IconProducts },
  { to: "/financeiro", label: "Financeiro", icon: IconFinance },
  { to: "/configuracoes", label: "Ajustes", icon: IconSettings },
];

export function Layout({ children }: { children: ReactNode }) {
  const { unread, user } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const firstName = user?.name.split(" ")[0] || "você";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="app-shell lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-white/5 bg-black/20 p-5 lg:flex lg:flex-col">
        <div className="mb-8 flex items-center gap-3">
          <img src={assetUrl("logo.svg")} alt="Kvant" className="h-11 w-11" />
          <p className="text-lg font-semibold tracking-tight">Kvant</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            return (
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
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="mt-4 rounded-2xl border border-white/5 bg-white/5 p-3 text-xs text-zinc-400">
          Olá, {firstName}
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="app-header sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-[#07090c]/85 px-4 backdrop-blur-xl lg:px-8">
          <div className="flex items-center gap-3">
            <img src={assetUrl("logo.svg")} alt="Kvant" className="h-9 w-9 lg:hidden" />
            <div>
              <p className="font-semibold lg:hidden">Kvant</p>
              <p className="hidden text-sm text-zinc-400 lg:block">
                {DESKTOP_NAV.find((n) => (n.to === "/" ? location.pathname === "/" : location.pathname.startsWith(n.to)))
                  ?.label ?? (location.pathname.startsWith("/painel") ? "Painel" : "Kvant")}
              </p>
              <p className="text-[11px] text-zinc-500 lg:hidden">Olá, {firstName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/painel")}
              className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/5 text-zinc-300"
              aria-label="Painel interno"
            >
              <IconShield className="h-4 w-4" />
            </button>
            <button
              onClick={() => navigate("/notificacoes")}
              className="relative grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/5 text-zinc-200"
              aria-label="Notificações"
            >
              <IconBell className="h-4 w-4" />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-emerald-400 px-1.5 text-[10px] font-bold text-zinc-950">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </button>
            <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-400/15 text-sm font-semibold text-emerald-200">
              {firstName.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>
        <main className="app-main flex-1 px-4 py-5 lg:px-8 lg:py-7">{children}</main>
      </div>

      <nav className="app-bottom-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-[#0b1016]/95 px-1 backdrop-blur-xl lg:hidden">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[11px] ${isActive ? "text-emerald-300" : "text-zinc-500"}`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

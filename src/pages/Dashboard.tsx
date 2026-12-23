import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { dateTime, methodLabel, money, statusLabel } from "../lib/format";
import { useApp } from "../context/store";
import type { DashboardData } from "../types";
import { Badge, Card, statusTone } from "../components/ui";
import { IconEye, IconEyeOff, MethodIcon } from "../components/Icons";

const PERIODS = [
  { id: "today", label: "Hoje" },
  { id: "7d", label: "7D" },
  { id: "30d", label: "30D" },
  { id: "all", label: "Total" },
] as const;

function AreaChart({ series }: { series: { label: string; valueCents: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 640;
  const height = 220;
  const max = Math.max(1, ...series.map((s) => s.valueCents));
  const points = series.map((point, index) => {
    const x = series.length <= 1 ? width / 2 : (index / (series.length - 1)) * width;
    const y = height - 18 - (point.valueCents / max) * (height - 36);
    return { ...point, x, y };
  });
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full">
        <defs>
          <linearGradient id="kvantArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#kvantArea)" />
        <path d={line} fill="none" stroke="#6ee7b7" strokeWidth="3" strokeLinejoin="round" />
        {points.map((point, index) => (
          <circle
            key={point.label + index}
            cx={point.x}
            cy={point.y}
            r={hover === index ? 5 : 0}
            fill="#ecfeff"
            onMouseEnter={() => setHover(index)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
        {points.map((point, index) => (
          <rect
            key={`hit-${index}`}
            x={point.x - width / series.length / 2}
            y={0}
            width={width / Math.max(series.length, 1)}
            height={height}
            fill="transparent"
            onMouseEnter={() => setHover(index)}
            onMouseLeave={() => setHover(null)}
            onTouchStart={() => setHover(index)}
          />
        ))}
      </svg>
      {hover != null && points[hover] && (
        <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-xl bg-black/80 px-3 py-1 text-xs">
          {points[hover].label} · {money(points[hover].valueCents)}
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { tick, user, hideValues, setHideValues } = useApp();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["id"]>("today");
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    const query = new URLSearchParams({ period });
    void api<DashboardData>(`/api/dashboard?${query}`)
      .then(setData)
      .catch(() =>
        setData({
          kpis: {
            revenueTodayCents: 0,
            revenuePeriodCents: 0,
            availableCents: 0,
            pendingCents: 0,
            approvedCount: 0,
            pendingPix: 0,
            conversionRate: 0,
            avgTicketCents: 0,
          },
          series: [],
          goal: { currentCents: 0, nextTargetCents: 1_000_000, targets: [1_000_000, 10_000_000, 50_000_000, 100_000_000] },
          recentSales: [],
        }),
      );
  }, [period, tick]);

  const goalPct = data ? Math.min(100, (data.goal.currentCents / data.goal.nextTargetCents) * 100) : 0;
  const shown = (cents: number) => (hideValues ? "R$ •••••" : money(cents));
  const firstName = user?.name.split(" ")[0] || "você";

  const metrics = useMemo(
    () =>
      data
        ? [
            ["Vendas aprovadas", String(data.kpis.approvedCount)],
            ["Conversão Pix", `${data.kpis.conversionRate}%`],
            ["Ticket médio", shown(data.kpis.avgTicketCents)],
            ["Faturamento", shown(data.kpis.revenuePeriodCents)],
          ]
        : [],
    [data, hideValues],
  );

  if (!data) return <p className="text-zinc-400">Carregando dashboard...</p>;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-zinc-400">Olá, {firstName}</p>
        <h1 className="text-2xl font-semibold lg:text-3xl">Seu painel</h1>
      </div>

      <section className="balance-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-100/80">Saldo disponível</p>
            <p className="mt-2 text-4xl font-semibold tracking-tight">{shown(data.kpis.availableCents)}</p>
          </div>
          <button
            className="grid h-10 w-10 place-items-center rounded-2xl bg-black/20 text-white"
            onClick={() => setHideValues(!hideValues)}
            aria-label={hideValues ? "Mostrar valores" : "Ocultar valores"}
          >
            {hideValues ? <IconEyeOff /> : <IconEye />}
          </button>
        </div>
        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-emerald-50/70">Saldo pendente</p>
            <p className="text-lg font-semibold">{shown(data.kpis.pendingCents)}</p>
          </div>
          <button
            onClick={() => navigate("/financeiro")}
            className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-emerald-950"
          >
            Saque
          </button>
        </div>
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {PERIODS.map((item) => (
          <button
            key={item.id}
            onClick={() => setPeriod(item.id)}
            className={`rounded-full px-4 py-1.5 text-sm ${period === item.id ? "bg-emerald-400 text-zinc-950" : "bg-white/5 text-zinc-300"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Faturamento</h2>
          <span className="text-xs text-zinc-500">{period === "today" ? "Por hora" : "Por dia"}</span>
        </div>
        <AreaChart series={data.series.length ? data.series : [{ label: "—", valueCents: 0 }]} />
      </Card>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-zinc-400">{label}</p>
            <p className="mt-2 text-xl font-semibold tracking-tight">{value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="font-semibold">Meta de faturamento</h2>
        <p className="mt-1 text-sm text-zinc-400">Próxima placa: {shown(data.goal.nextTargetCents)}</p>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/5">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${goalPct}%` }} />
        </div>
        <p className="mt-2 text-sm">
          {shown(data.goal.currentCents)} · {goalPct.toFixed(1)}%
        </p>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Vendas recentes</h2>
          <button className="text-xs text-emerald-300" onClick={() => navigate("/vendas")}>
            Ver todas
          </button>
        </div>
        <div className="space-y-2">
          {data.recentSales.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-zinc-500">
              Nenhuma venda ainda. Quando uma venda for aprovada, ela aparece aqui ao vivo.
            </div>
          )}
          {data.recentSales.map((sale) => (
            <div key={sale.id} className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-3">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
                <MethodIcon method={sale.method} className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{sale.productName}</p>
                <p className="text-xs text-zinc-400">
                  {methodLabel(sale.method)} · {dateTime(sale.createdAt)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{shown(sale.netCents)}</p>
                <Badge tone={statusTone(sale.status)}>{statusLabel(sale.status)}</Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

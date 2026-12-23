import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { dateTime, methodLabel, money, originLabel, statusLabel } from "../lib/format";
import { useApp } from "../context/store";
import type { DashboardData, Product } from "../types";
import { Badge, Card, Select, statusTone } from "../components/ui";

const PERIODS = [
  { id: "today", label: "Hoje" },
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "all", label: "Tudo" },
] as const;

export default function Dashboard() {
  const { tick } = useApp();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["id"]>("7d");
  const [productId, setProductId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [data, setData] = useState<DashboardData | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    void api<Product[]>("/api/products").then(setProducts).catch(() => undefined);
  }, []);

  useEffect(() => {
    const query = new URLSearchParams({ period });
    if (productId) query.set("productId", productId);
    void api<DashboardData>(`/api/dashboard?${query}`).then(setData).catch(() => undefined);
  }, [period, productId, tick]);

  const max = useMemo(() => Math.max(1, ...(data?.series.map((s) => s.valueCents) ?? [1])), [data]);
  const goalPct = data ? Math.min(100, (data.goal.currentCents / data.goal.nextTargetCents) * 100) : 0;

  if (!data) return <p className="text-zinc-400">Carregando dashboard...</p>;

  const kpis = [
    ["Faturamento hoje", money(data.kpis.revenueTodayCents)],
    ["Faturamento no período", money(data.kpis.revenuePeriodCents)],
    ["Saldo disponível", money(data.kpis.availableCents)],
    ["Saldo pendente", money(data.kpis.pendingCents)],
    ["Vendas aprovadas", String(data.kpis.approvedCount)],
    ["Pix pendentes", String(data.kpis.pendingPix)],
    ["Taxa de conversão", `${data.kpis.conversionRate}%`],
    ["Ticket médio", money(data.kpis.avgTicketCents)],
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Operação ao vivo</p>
          <h1 className="text-3xl font-semibold">Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((item) => (
            <button
              key={item.id}
              onClick={() => setPeriod(item.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${period === item.id ? "bg-emerald-400 text-zinc-950" : "bg-white/5 text-zinc-300"}`}
            >
              {item.label}
            </button>
          ))}
          <Select value={productId} onChange={(e) => setProductId(e.target.value)} className="w-48">
            <option value="">Todos os produtos</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-zinc-400">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Faturamento</h2>
            <span className="text-xs text-zinc-500">{period === "today" ? "Por hora" : "Por dia"}</span>
          </div>
          <div className="flex h-56 items-end gap-1">
            {data.series.map((point, index) => (
              <div
                key={point.label + index}
                className="group relative flex h-full flex-1 flex-col items-center justify-end"
                onMouseEnter={() => setHover(index)}
                onMouseLeave={() => setHover(null)}
              >
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-emerald-500 to-cyan-300 transition"
                  style={{ height: `${Math.max(8, (point.valueCents / max) * 208)}px` }}
                />
                {hover === index && (
                  <div className="absolute -top-8 z-10 whitespace-nowrap rounded-lg bg-black/80 px-2 py-1 text-[10px]">
                    {point.label} · {money(point.valueCents)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="font-semibold">Metas e placas</h2>
          <p className="mt-1 text-sm text-zinc-400">Próxima placa: {money(data.goal.nextTargetCents)}</p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/5">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${goalPct}%` }} />
          </div>
          <p className="mt-2 text-sm">
            {money(data.goal.currentCents)} · {goalPct.toFixed(1)}%
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {data.goal.targets.map((target) => (
              <div
                key={target}
                className={`rounded-2xl border px-3 py-2 text-sm ${
                  data.goal.currentCents >= target ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-white/10 text-zinc-400"
                }`}
              >
                {money(target)}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-4 font-semibold">Feed ao vivo</h2>
        <div className="space-y-2">
          {data.recentSales.map((sale) => (
            <div key={sale.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-3">
              <div>
                <p className="font-medium">{sale.customerName}</p>
                <p className="text-xs text-zinc-400">
                  {sale.productName} · {methodLabel(sale.method)} · {originLabel(sale.origin)} · {dateTime(sale.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={statusTone(sale.status)}>{statusLabel(sale.status)}</Badge>
                <span className="font-semibold">{money(sale.netCents)}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

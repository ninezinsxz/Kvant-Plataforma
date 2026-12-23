import { db, schema } from "./db.ts";
import { serializeSale } from "./sales.ts";

export type Period = "today" | "7d" | "30d" | "all";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function periodStart(period: Period): Date | null {
  if (period === "all") return null;
  if (period === "today") return startOfToday();
  const days = period === "7d" ? 7 : 30;
  return new Date(Date.now() - days * 86400000);
}

export function financeSnapshot() {
  const sales = db.select().from(schema.sales).all();
  const withdrawals = db.select().from(schema.withdrawals).all();
  const approved = sales.filter((s) => s.status === "approved");
  const availableGross = approved
    .filter((s) => s.method === "pix" || s.method === "boleto")
    .reduce((sum, s) => sum + s.netCents, 0);
  const pending = approved.filter((s) => s.method === "card").reduce((sum, s) => sum + s.netCents, 0);
  const withdrawn = withdrawals
    .filter((w) => w.status === "paid" || w.status === "processing")
    .reduce((sum, w) => sum + w.amountCents, 0);
  return {
    availableCents: Math.max(0, availableGross - withdrawn),
    pendingCents: pending,
    withdrawnCents: withdrawn,
    approvedNetCents: approved.reduce((sum, s) => sum + s.netCents, 0),
  };
}

export function dashboard(period: Period, productId?: string) {
  const sales = db
    .select()
    .from(schema.sales)
    .all()
    .filter((s) => !productId || s.productId === productId);
  const start = periodStart(period);
  const inPeriod = sales.filter((s) => !start || new Date(s.createdAt) >= start);
  const todayStart = startOfToday();
  const todaySales = sales.filter((s) => new Date(s.createdAt) >= todayStart);
  const approvedPeriod = inPeriod.filter((s) => s.status === "approved");
  const approvedToday = todaySales.filter((s) => s.status === "approved");
  const pendingPix = inPeriod.filter((s) => s.status === "pending_pix").length;
  const attempts = inPeriod.length;
  const finance = financeSnapshot();
  const lifetimeApproved = db
    .select()
    .from(schema.sales)
    .all()
    .filter((s) => s.status === "approved")
    .reduce((sum, s) => sum + s.netCents, 0);

  const series = buildSeries(period, approvedPeriod);
  const targets = [1_000_000, 10_000_000, 50_000_000, 100_000_000];
  const nextTarget = targets.find((t) => lifetimeApproved < t) ?? targets[targets.length - 1];

  const recent = sales
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12)
    .map(serializeSale);

  return {
    kpis: {
      revenueTodayCents: approvedToday.reduce((sum, s) => sum + s.netCents, 0),
      revenuePeriodCents: approvedPeriod.reduce((sum, s) => sum + s.netCents, 0),
      availableCents: finance.availableCents,
      pendingCents: finance.pendingCents,
      approvedCount: approvedPeriod.length,
      pendingPix,
      conversionRate: attempts ? Math.round((approvedPeriod.length / attempts) * 1000) / 10 : 0,
      avgTicketCents: approvedPeriod.length
        ? Math.round(approvedPeriod.reduce((sum, s) => sum + s.grossCents, 0) / approvedPeriod.length)
        : 0,
    },
    series,
    goal: {
      currentCents: lifetimeApproved,
      nextTargetCents: nextTarget,
      targets,
    },
    recentSales: recent,
    finance,
  };
}

function buildSeries(period: Period, sales: typeof schema.sales.$inferSelect[]) {
  if (period === "today") {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      label: `${String(hour).padStart(2, "0")}h`,
      valueCents: 0,
    }));
    for (const sale of sales) {
      const hour = new Date(sale.createdAt).getHours();
      buckets[hour].valueCents += sale.netCents;
    }
    return buckets;
  }

  const days = period === "7d" ? 7 : period === "30d" ? 30 : 45;
  const buckets: { label: string; valueCents: number; key: string }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    buckets.push({
      key,
      label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      valueCents: 0,
    });
  }
  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const sale of sales) {
    const key = new Date(sale.createdAt).toISOString().slice(0, 10);
    const bucket = map.get(key);
    if (bucket) bucket.valueCents += sale.netCents;
  }
  return buckets.map(({ label, valueCents }) => ({ label, valueCents }));
}

import QRCode from "qrcode";
import type { Coupon, EngineConfig, FakeProduct, NotificationItem, Product, Sale } from "../types";
import { emitLocal } from "./events";
import {
  defaultEngine,
  ensureProductFromFake,
  loadLocal,
  newId,
  resetDashboardData,
  saveLocal,
  type LocalCustomer,
  type LocalState,
} from "./local-db";
import {
  boletoCode,
  formatMoney,
  hashPassword,
  netFromGross,
  nowIso,
  pixPayload,
  slugify,
} from "./money";

type Period = "today" | "7d" | "30d" | "all";

const FIRST = [
  "Ana", "Bruno", "Camila", "Diego", "Elena", "Felipe", "Giovana", "Henrique", "Isabela", "João",
  "Karina", "Lucas", "Marina", "Nicolas", "Olívia", "Paulo", "Rafael", "Sofia", "Thiago", "Larissa",
];
const LAST = [
  "Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira", "Lima", "Gomes",
];

let engineTimer: number | null = null;
let engineRunning = false;

function fail(message: string, status = 400): never {
  const error = new Error(message) as Error & { status?: number };
  error.status = status;
  throw error;
}

function parsePath(path: string): { pathname: string; query: URLSearchParams } {
  const url = new URL(path, "http://kvant.local");
  return { pathname: url.pathname, query: url.searchParams };
}

function bodyOf(options?: RequestInit): Record<string, unknown> {
  if (!options?.body) return {};
  if (typeof options.body === "string") {
    try {
      return JSON.parse(options.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function methodOf(options?: RequestInit): string {
  return (options?.method || "GET").toUpperCase();
}

function randomBuyer() {
  const name = `${FIRST[Math.floor(Math.random() * FIRST.length)]} ${LAST[Math.floor(Math.random() * LAST.length)]}`;
  const email = `${name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, ".")}${Math.floor(Math.random() * 90 + 10)}@email.com`;
  return { name, email, phone: `119${Math.floor(10000000 + Math.random() * 89999999)}`, document: "" };
}

function pickMethod(config: EngineConfig): "pix" | "card" | "boleto" {
  const total = Math.max(1, config.pctPix + config.pctCard + config.pctBoleto);
  const roll = Math.random() * total;
  if (roll < config.pctPix) return "pix";
  if (roll < config.pctPix + config.pctCard) return "card";
  return "boleto";
}

function upsertCustomer(state: LocalState, input: { name: string; email: string; phone?: string; document?: string }): LocalCustomer {
  const existing = state.customers.find((c) => c.email.toLowerCase() === input.email.toLowerCase());
  if (existing) {
    existing.name = input.name;
    existing.phone = input.phone ?? existing.phone;
    existing.document = input.document ?? existing.document;
    return existing;
  }
  const customer: LocalCustomer = {
    id: newId(),
    name: input.name,
    email: input.email,
    phone: input.phone ?? "",
    document: input.document ?? "",
    createdAt: nowIso(),
  };
  state.customers.push(customer);
  return customer;
}

function productLookup(state: LocalState, productId: string): { name: string; slug: string; checkoutColor: string } {
  const product = state.products.find((p) => p.id === productId);
  if (product) return { name: product.name, slug: product.slug, checkoutColor: product.checkoutColor };
  const fake = state.fakeProducts.find((p) => p.id === productId);
  if (fake) return { name: fake.name, slug: "", checkoutColor: "#34d399" };
  return { name: "Produto", slug: "", checkoutColor: "#34d399" };
}

function serializeSale(state: LocalState, sale: Sale): Sale {
  const product = productLookup(state, sale.productId);
  const customer = state.customers.find((c) => c.id === sale.customerId);
  return {
    ...sale,
    productName: sale.productName || product.name,
    productSlug: sale.productSlug || product.slug,
    checkoutColor: sale.checkoutColor || product.checkoutColor,
    customerName: sale.customerName || customer?.name || "Cliente",
    customerEmail: sale.customerEmail || customer?.email || "",
    customerPhone: sale.customerPhone || customer?.phone || "",
    customerDocument: sale.customerDocument || customer?.document || "",
  };
}

function pushNotification(state: LocalState, saleId: string, title: string, body: string, type: string): NotificationItem {
  const note: NotificationItem = {
    id: newId(),
    saleId,
    title,
    body,
    type,
    read: 0,
    createdAt: nowIso(),
  };
  state.notifications.unshift(note);
  emitLocal("notification", note);
  return note;
}

async function createSale(
  state: LocalState,
  input: {
    productId: string;
    customer: { name: string; email: string; phone?: string; document?: string };
    method: "pix" | "card" | "boleto";
    origin: "checkout" | "automatic";
    status: "approved" | "pending_pix" | "pending_boleto";
    grossCents: number;
    netCents?: number | null;
    bumpCents?: number;
    couponCode?: string | null;
    installments?: number;
    productName?: string;
  },
): Promise<Sale> {
  const product = state.products.find((p) => p.id === input.productId);
  const fake = state.fakeProducts.find((p) => p.id === input.productId);
  if (!product && !fake) fail("Produto não encontrado", 404);

  const { feeCents, netCents } = netFromGross(input.grossCents, input.netCents ?? fake?.netCents ?? null);
  const customer = upsertCustomer(state, input.customer);
  const id = newId();
  const createdAt = nowIso();
  const approved = input.status === "approved";
  const sale: Sale = {
    id,
    productId: input.productId,
    customerId: customer.id,
    status: input.status,
    method: input.method,
    origin: input.origin,
    grossCents: input.grossCents,
    feeCents,
    netCents,
    bumpCents: input.bumpCents ?? 0,
    couponCode: input.couponCode ?? null,
    installments: input.installments ?? 1,
    pixCode: input.method === "pix" ? pixPayload(input.grossCents, id) : null,
    boletoCode: input.method === "boleto" ? boletoCode() : null,
    createdAt,
    approvedAt: approved ? createdAt : null,
    refundedAt: null,
    productName: input.productName || product?.name || fake?.name || "Produto",
    productSlug: product?.slug || "",
    checkoutColor: product?.checkoutColor || "#34d399",
    customerName: customer.name,
    customerEmail: customer.email,
    customerPhone: customer.phone,
    customerDocument: customer.document,
  };
  state.sales.push(sale);

  if (sale.status === "approved") {
    pushNotification(state, sale.id, "Venda aprovada!", `${formatMoney(sale.netCents)} · ${sale.productName}`, "sale.approved");
  } else if (sale.status === "pending_pix") {
    pushNotification(state, sale.id, "Pix gerado!", `${formatMoney(sale.grossCents)} · ${sale.productName}`, "pix.generated");
  } else {
    pushNotification(state, sale.id, "Boleto gerado", `${formatMoney(sale.grossCents)} · ${sale.productName}`, "boleto.generated");
  }
  emitLocal("sale", sale);
  return sale;
}

function financeSnapshot(state: LocalState) {
  const approved = state.sales.filter((s) => s.status === "approved");
  const availableGross = approved
    .filter((s) => s.method === "pix" || s.method === "boleto")
    .reduce((sum, s) => sum + s.netCents, 0);
  const pending = approved.filter((s) => s.method === "card").reduce((sum, s) => sum + s.netCents, 0);
  const withdrawn = state.withdrawals
    .filter((w) => w.status === "paid" || w.status === "processing")
    .reduce((sum, w) => sum + w.amountCents, 0);
  return {
    availableCents: Math.max(0, availableGross - withdrawn),
    pendingCents: pending,
    withdrawnCents: withdrawn,
    approvedNetCents: approved.reduce((sum, s) => sum + s.netCents, 0),
  };
}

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

function buildSeries(period: Period, sales: Sale[]) {
  if (period === "today") {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      label: `${String(hour).padStart(2, "0")}h`,
      valueCents: 0,
    }));
    for (const sale of sales) {
      buckets[new Date(sale.createdAt).getHours()].valueCents += sale.netCents;
    }
    return buckets;
  }
  const days = period === "7d" ? 7 : period === "30d" ? 30 : 45;
  const buckets: { label: string; valueCents: number; key: string }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    buckets.push({
      key: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      valueCents: 0,
    });
  }
  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const sale of sales) {
    const bucket = map.get(new Date(sale.createdAt).toISOString().slice(0, 10));
    if (bucket) bucket.valueCents += sale.netCents;
  }
  return buckets.map(({ label, valueCents }) => ({ label, valueCents }));
}

function dashboard(state: LocalState, period: Period, productId?: string) {
  const sales = state.sales.filter((s) => !productId || s.productId === productId).map((s) => serializeSale(state, s));
  const start = periodStart(period);
  const inPeriod = sales.filter((s) => !start || new Date(s.createdAt) >= start);
  const todaySales = sales.filter((s) => new Date(s.createdAt) >= startOfToday());
  const approvedPeriod = inPeriod.filter((s) => s.status === "approved");
  const approvedToday = todaySales.filter((s) => s.status === "approved");
  const finance = financeSnapshot(state);
  const lifetimeApproved = state.sales.filter((s) => s.status === "approved").reduce((sum, s) => sum + s.netCents, 0);
  const targets = [1_000_000, 10_000_000, 50_000_000, 100_000_000];
  const nextTarget = targets.find((t) => lifetimeApproved < t) ?? targets[targets.length - 1];
  return {
    kpis: {
      revenueTodayCents: approvedToday.reduce((sum, s) => sum + s.netCents, 0),
      revenuePeriodCents: approvedPeriod.reduce((sum, s) => sum + s.netCents, 0),
      availableCents: finance.availableCents,
      pendingCents: finance.pendingCents,
      approvedCount: approvedPeriod.length,
      pendingPix: inPeriod.filter((s) => s.status === "pending_pix").length,
      conversionRate: inPeriod.length ? Math.round((approvedPeriod.length / inPeriod.length) * 1000) / 10 : 0,
      avgTicketCents: approvedPeriod.length
        ? Math.round(approvedPeriod.reduce((sum, s) => sum + s.grossCents, 0) / approvedPeriod.length)
        : 0,
    },
    series: buildSeries(period, approvedPeriod),
    goal: { currentCents: lifetimeApproved, nextTargetCents: nextTarget, targets },
    recentSales: sales.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12),
    finance,
  };
}

function pickFakeOrProduct(state: LocalState, productId?: string): { id: string; name: string; priceCents: number; netCents?: number } {
  if (productId) {
    const fake = state.fakeProducts.find((p) => p.id === productId);
    if (fake) {
      ensureProductFromFake(state, fake);
      return fake;
    }
    const product = state.products.find((p) => p.id === productId);
    if (product) return product;
    fail("Produto não encontrado", 404);
  }
  if (state.fakeProducts.length) {
    const fake = state.fakeProducts[Math.floor(Math.random() * state.fakeProducts.length)];
    ensureProductFromFake(state, fake);
    return fake;
  }
  const active = state.products.filter((p) => p.active === 1);
  if (!active.length) fail("Cadastre um produto para notificação antes de gerar a venda");
  const selected = state.engine.productIds.length
    ? active.filter((p) => state.engine.productIds.includes(p.id))
    : active;
  const pool = selected.length ? selected : active;
  return pool[Math.floor(Math.random() * pool.length)];
}

async function generateAutomaticSale(options?: {
  productId?: string;
  customGrossCents?: number;
  forceApproved?: boolean;
  method?: "pix" | "card" | "boleto";
}) {
  const state = loadLocal();
  const product = pickFakeOrProduct(state, options?.productId);
  const method = options?.method || pickMethod(state.engine);
  const approvedChance = options?.forceApproved ? 100 : state.engine.approvalRate;
  let status: "approved" | "pending_pix" | "pending_boleto" = "approved";
  if (method === "pix" && Math.random() * 100 > approvedChance) status = "pending_pix";
  if (method === "boleto" && Math.random() * 100 > approvedChance) status = "pending_boleto";
  const sale = await createSale(state, {
    productId: product.id,
    customer: randomBuyer(),
    method,
    origin: "automatic",
    status,
    grossCents: options?.customGrossCents ?? product.priceCents,
    netCents: "netCents" in product ? product.netCents : null,
    productName: product.name,
  });
  saveLocal(state);
  emitLocal("engine", { lastSaleId: sale.id, at: sale.createdAt });
  return sale;
}

function nextDelay(config: EngineConfig): number {
  if (config.intervalMode === "random") {
    const min = Math.max(2000, config.intervalMinMs);
    const max = Math.max(min, config.intervalMaxMs);
    return Math.floor(min + Math.random() * (max - min));
  }
  return Math.max(2000, config.intervalMs);
}

function scheduleEngine() {
  if (engineTimer) window.clearTimeout(engineTimer);
  const config = loadLocal().engine;
  if (!config.enabled) {
    engineRunning = false;
    emitLocal("engine", { enabled: false });
    return;
  }
  engineRunning = true;
  engineTimer = window.setTimeout(async () => {
    try {
      if (loadLocal().engine.enabled) await generateAutomaticSale();
    } catch {
      /* keep looping even if a product is missing */
    } finally {
      scheduleEngine();
    }
  }, nextDelay(config));
}

export function startLocalEngineLoop(): void {
  scheduleEngine();
}

function productsWithCoupons(state: LocalState): Product[] {
  return state.products.map((product) => ({
    ...product,
    coupons: state.coupons.filter((c) => !c.productId || c.productId === product.id),
  }));
}

export async function localApi<T>(path: string, options?: RequestInit): Promise<T> {
  const { pathname, query } = parsePath(path);
  const method = methodOf(options);
  const body = bodyOf(options);
  const state = loadLocal();

  if (pathname === "/api/health") return { ok: true, name: "Kvant", local: true } as T;

  if (pathname === "/api/auth/register" && method === "POST") {
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = String(body.phone || "").trim();
    if (!name || !email || password.length < 6) fail("Informe nome, e-mail e senha com pelo menos 6 caracteres");
    if (state.users.some((u) => u.email === email)) fail("Este e-mail já está cadastrado");
    const user = {
      id: newId(),
      name,
      email,
      phone,
      createdAt: nowIso(),
      passwordHash: await hashPassword(password),
    };
    state.users.push(user);
    state.sessionUserId = user.id;
    saveLocal(state);
    const { passwordHash: _, ...safe } = user;
    return { token: user.id, user: safe } as T;
  }

  if (pathname === "/api/auth/login" && method === "POST") {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const user = state.users.find((u) => u.email === email);
    if (!user || user.passwordHash !== (await hashPassword(password))) fail("E-mail ou senha inválidos", 401);
    state.sessionUserId = user.id;
    saveLocal(state);
    const { passwordHash: _, ...safe } = user;
    return { token: user.id, user: safe } as T;
  }

  if (pathname === "/api/auth/me") {
    const user = state.users.find((u) => u.id === state.sessionUserId);
    if (!user) fail("Sessão expirada", 401);
    const { passwordHash: _, ...safe } = user;
    return { user: safe } as T;
  }

  if (pathname === "/api/auth/logout" && method === "POST") {
    state.sessionUserId = null;
    saveLocal(state);
    return { ok: true } as T;
  }

  if (pathname === "/api/dashboard") {
    const period = (query.get("period") || "7d") as Period;
    return dashboard(state, ["today", "7d", "30d", "all"].includes(period) ? period : "7d", query.get("productId") || undefined) as T;
  }

  if (pathname === "/api/dashboard/reset" && method === "POST") {
    resetDashboardData(state);
    saveLocal(state);
    emitLocal("sale", { reset: true });
    emitLocal("engine", { reset: true });
    return { ok: true } as T;
  }

  if (pathname === "/api/products" && method === "GET") return productsWithCoupons(state) as T;

  if (pathname === "/api/products" && method === "POST") {
    if (!body.name || !body.priceCents) fail("Nome e preço são obrigatórios");
    let slug = slugify(String(body.slug || body.name));
    if (state.products.some((p) => p.slug === slug)) slug = `${slug}-${Math.floor(Math.random() * 90 + 10)}`;
    const product: Product = {
      id: newId(),
      slug,
      name: String(body.name),
      description: String(body.description || ""),
      priceCents: Number(body.priceCents),
      comparePriceCents: body.comparePriceCents ? Number(body.comparePriceCents) : null,
      imageUrl: String(body.imageUrl || ""),
      category: String(body.category || "Geral"),
      checkoutColor: String(body.checkoutColor || "#34d399"),
      orderBumpProductId: (body.orderBumpProductId as string) || null,
      orderBumpPriceCents: body.orderBumpPriceCents ? Number(body.orderBumpPriceCents) : null,
      upsellProductId: (body.upsellProductId as string) || null,
      active: body.active === 0 ? 0 : 1,
      createdAt: nowIso(),
    };
    state.products.push(product);
    if (Array.isArray(body.coupons)) {
      for (const coupon of body.coupons as Coupon[]) {
        if (!coupon.code) continue;
        state.coupons.push({
          id: newId(),
          productId: product.id,
          code: String(coupon.code).toUpperCase(),
          discountType: coupon.discountType === "fixed" ? "fixed" : "percent",
          discountValue: Number(coupon.discountValue || 0),
          active: 1,
        });
      }
    }
    saveLocal(state);
    return product as T;
  }

  const productMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
  if (productMatch && method === "GET") {
    const product = productsWithCoupons(state).find((p) => p.id === productMatch[1]);
    if (!product) fail("Produto não encontrado", 404);
    return product as T;
  }
  if (productMatch && method === "PUT") {
    const product = state.products.find((p) => p.id === productMatch[1]);
    if (!product) fail("Produto não encontrado", 404);
    product.name = body.name != null ? String(body.name) : product.name;
    product.slug = body.slug ? slugify(String(body.slug)) : product.slug;
    product.description = body.description != null ? String(body.description) : product.description;
    product.priceCents = body.priceCents != null ? Number(body.priceCents) : product.priceCents;
    product.comparePriceCents = body.comparePriceCents != null ? Number(body.comparePriceCents) : product.comparePriceCents;
    product.imageUrl = body.imageUrl != null ? String(body.imageUrl) : product.imageUrl;
    product.category = body.category != null ? String(body.category) : product.category;
    product.checkoutColor = body.checkoutColor != null ? String(body.checkoutColor) : product.checkoutColor;
    product.orderBumpProductId = body.orderBumpProductId === undefined ? product.orderBumpProductId : ((body.orderBumpProductId as string) || null);
    product.orderBumpPriceCents = body.orderBumpPriceCents === undefined ? product.orderBumpPriceCents : Number(body.orderBumpPriceCents) || null;
    product.active = body.active === undefined ? product.active : body.active ? 1 : 0;
    if (Array.isArray(body.coupons)) {
      state.coupons = state.coupons.filter((c) => c.productId !== product.id);
      for (const coupon of body.coupons as Coupon[]) {
        if (!coupon.code) continue;
        state.coupons.push({
          id: newId(),
          productId: product.id,
          code: String(coupon.code).toUpperCase(),
          discountType: coupon.discountType === "fixed" ? "fixed" : "percent",
          discountValue: Number(coupon.discountValue || 0),
          active: 1,
        });
      }
    }
    saveLocal(state);
    return product as T;
  }
  if (productMatch && method === "DELETE") {
    state.products = state.products.filter((p) => p.id !== productMatch[1]);
    saveLocal(state);
    return { ok: true } as T;
  }

  if (pathname === "/api/fake-products" && method === "GET") return state.fakeProducts as T;
  if (pathname === "/api/fake-products" && method === "POST") {
    const name = String(body.name || "").trim();
    const priceCents = Number(body.priceCents || 0);
    if (!name || priceCents <= 0) fail("Informe nome e valor do produto");
    const fake: FakeProduct = {
      id: newId(),
      name,
      description: String(body.description || ""),
      category: String(body.category || "Infoproduto"),
      priceCents,
      netCents: body.netCents != null ? Number(body.netCents) : netFromGross(priceCents).netCents,
      createdAt: nowIso(),
    };
    state.fakeProducts.push(fake);
    ensureProductFromFake(state, fake);
    saveLocal(state);
    return fake as T;
  }
  const fakeMatch = pathname.match(/^\/api\/fake-products\/([^/]+)$/);
  if (fakeMatch && method === "PUT") {
    const fake = state.fakeProducts.find((p) => p.id === fakeMatch[1]);
    if (!fake) fail("Produto não encontrado", 404);
    fake.name = body.name != null ? String(body.name) : fake.name;
    fake.description = body.description != null ? String(body.description) : fake.description;
    fake.category = body.category != null ? String(body.category) : fake.category;
    fake.priceCents = body.priceCents != null ? Number(body.priceCents) : fake.priceCents;
    fake.netCents = body.netCents != null ? Number(body.netCents) : fake.netCents;
    ensureProductFromFake(state, fake);
    saveLocal(state);
    return fake as T;
  }
  if (fakeMatch && method === "DELETE") {
    state.fakeProducts = state.fakeProducts.filter((p) => p.id !== fakeMatch[1]);
    saveLocal(state);
    return { ok: true } as T;
  }

  const checkoutMatch = pathname.match(/^\/api\/checkout\/([^/]+)$/);
  if (checkoutMatch && method === "GET") {
    const product = state.products.find((p) => p.slug === checkoutMatch[1] && p.active === 1);
    if (!product) fail("Checkout indisponível", 404);
    const bump = product.orderBumpProductId ? state.products.find((p) => p.id === product.orderBumpProductId) || null : null;
    const upsell = product.upsellProductId ? state.products.find((p) => p.id === product.upsellProductId) || null : null;
    return { product, bump, upsell, pixels: state.pixels } as T;
  }
  const couponMatch = pathname.match(/^\/api\/checkout\/([^/]+)\/coupon$/);
  if (couponMatch && method === "POST") {
    const product = state.products.find((p) => p.slug === couponMatch[1]);
    if (!product) fail("Produto não encontrado", 404);
    const code = String(body.code || "").toUpperCase();
    const coupon = state.coupons.find((c) => c.active === 1 && c.code === code && (!c.productId || c.productId === product.id));
    if (!coupon) fail("Cupom inválido", 404);
    return coupon as T;
  }
  if (checkoutMatch && method === "POST") {
    const product = state.products.find((p) => p.slug === checkoutMatch[1] && p.active === 1);
    if (!product) fail("Checkout indisponível", 404);
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim();
    if (!name || !email) fail("Informe nome e e-mail");
    const pay = body.method === "card" || body.method === "boleto" ? body.method : "pix";
    let gross = product.priceCents;
    let bumpCents = 0;
    if (body.includeBump && product.orderBumpProductId && product.orderBumpPriceCents) {
      bumpCents = product.orderBumpPriceCents;
      gross += bumpCents;
    }
    let couponCode: string | null = null;
    if (body.couponCode) {
      const coupon = state.coupons.find(
        (c) => c.active === 1 && c.code === String(body.couponCode).toUpperCase() && (!c.productId || c.productId === product.id),
      );
      if (coupon) {
        couponCode = coupon.code;
        gross = coupon.discountType === "percent" ? Math.round(gross * (1 - coupon.discountValue / 100)) : Math.max(100, gross - coupon.discountValue);
      }
    }
    const status = pay === "pix" ? "pending_pix" : pay === "boleto" ? "pending_boleto" : "approved";
    const sale = await createSale(state, {
      productId: product.id,
      customer: { name, email, phone: String(body.phone || ""), document: String(body.document || "") },
      method: pay,
      origin: "checkout",
      status,
      grossCents: gross,
      bumpCents,
      couponCode,
      installments: pay === "card" ? Math.min(12, Math.max(1, Number(body.installments || 1))) : 1,
    });
    saveLocal(state);
    const qrDataUrl = sale.pixCode ? await QRCode.toDataURL(sale.pixCode, { margin: 1, width: 280 }) : null;
    return { sale, qrDataUrl } as T;
  }

  if (pathname === "/api/sales" && method === "GET") {
    let rows = state.sales.map((s) => serializeSale(state, s));
    const q = (query.get("q") || "").toLowerCase();
    const status = query.get("status") || "";
    const pay = query.get("method") || "";
    const origin = query.get("origin") || "";
    const productId = query.get("productId") || "";
    if (status) rows = rows.filter((s) => s.status === status);
    if (pay) rows = rows.filter((s) => s.method === pay);
    if (origin) rows = rows.filter((s) => s.origin === origin);
    if (productId) rows = rows.filter((s) => s.productId === productId);
    if (q) {
      rows = rows.filter(
        (s) =>
          s.customerName.toLowerCase().includes(q) ||
          s.customerEmail.toLowerCase().includes(q) ||
          s.productName.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q),
      );
    }
    rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return rows as T;
  }

  const saleMatch = pathname.match(/^\/api\/sales\/([^/]+)$/);
  if (saleMatch && method === "GET") {
    const sale = state.sales.find((s) => s.id === saleMatch[1]);
    if (!sale) fail("Venda não encontrada", 404);
    const serialized = serializeSale(state, sale);
    const qrDataUrl = serialized.pixCode ? await QRCode.toDataURL(serialized.pixCode, { margin: 1, width: 240 }) : null;
    const product = state.products.find((p) => p.id === sale.productId);
    const upsell = product?.upsellProductId ? state.products.find((p) => p.id === product.upsellProductId) || null : null;
    return { ...serialized, qrDataUrl, upsell } as T;
  }

  const approveMatch = pathname.match(/^\/api\/sales\/([^/]+)\/approve-pix$/);
  if (approveMatch && method === "POST") {
    const sale = state.sales.find((s) => s.id === approveMatch[1]);
    if (!sale) fail("Venda não encontrada", 404);
    if (sale.status === "refunded") fail("Venda reembolsada");
    sale.status = "approved";
    sale.approvedAt = nowIso();
    const updated = serializeSale(state, sale);
    pushNotification(state, updated.id, "Venda aprovada!", `${formatMoney(updated.netCents)} · ${updated.productName}`, "sale.approved");
    saveLocal(state);
    emitLocal("sale", updated);
    return updated as T;
  }

  const refundMatch = pathname.match(/^\/api\/sales\/([^/]+)\/refund$/);
  if (refundMatch && method === "POST") {
    const sale = state.sales.find((s) => s.id === refundMatch[1]);
    if (!sale) fail("Venda não encontrada", 404);
    if (sale.status !== "approved") fail("Somente vendas aprovadas podem ser reembolsadas");
    sale.status = "refunded";
    sale.refundedAt = nowIso();
    const updated = serializeSale(state, sale);
    pushNotification(state, updated.id, "Reembolso realizado", `${formatMoney(updated.grossCents)} · ${updated.productName}`, "sale.refunded");
    saveLocal(state);
    emitLocal("sale", updated);
    return updated as T;
  }

  if (pathname === "/api/sales/clear-automatic" && method === "POST") {
    const autos = state.sales.filter((s) => s.origin === "automatic");
    const ids = new Set(autos.map((s) => s.id));
    state.sales = state.sales.filter((s) => s.origin !== "automatic");
    state.notifications = state.notifications.filter((n) => !n.saleId || !ids.has(n.saleId));
    saveLocal(state);
    emitLocal("sale", { cleared: true });
    return { ok: true, removed: autos.length } as T;
  }

  if (pathname === "/api/customers") {
    return state.customers
      .map((customer) => {
        const own = state.sales.filter((s) => s.customerId === customer.id);
        const approved = own.filter((s) => s.status === "approved");
        return {
          ...customer,
          salesCount: own.length,
          approvedCount: approved.length,
          spentCents: approved.reduce((sum, s) => sum + s.grossCents, 0),
          lastSaleAt: own.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.createdAt ?? customer.createdAt,
        };
      })
      .sort((a, b) => b.lastSaleAt.localeCompare(a.lastSaleAt)) as T;
  }

  if (pathname === "/api/finance") {
    return {
      ...financeSnapshot(state),
      withdrawals: state.withdrawals.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    } as T;
  }

  if (pathname === "/api/withdrawals" && method === "POST") {
    const pixKey = String(body.pixKey || "").trim();
    const amountCents = Number(body.amountCents || 0);
    const finance = financeSnapshot(state);
    if (!pixKey) fail("Informe a chave Pix");
    if (amountCents < 100) fail("Valor mínimo de R$ 1,00");
    if (amountCents > finance.availableCents) fail("Saldo disponível insuficiente");
    const row = { id: newId(), pixKey, amountCents, status: "paid", createdAt: nowIso() };
    state.withdrawals.push(row);
    saveLocal(state);
    emitLocal("sale", { withdrawal: row.id });
    return { withdrawal: row, finance: financeSnapshot(state) } as T;
  }

  if (pathname === "/api/notifications") {
    const items = state.notifications.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { unread: items.filter((n) => n.read === 0).length, items: items.slice(0, 100) } as T;
  }
  if (pathname === "/api/notifications/read" && method === "POST") {
    for (const note of state.notifications) note.read = 1;
    saveLocal(state);
    return { ok: true } as T;
  }

  if (pathname === "/api/engine" && method === "GET") return { ...state.engine, running: engineRunning } as T;
  if (pathname === "/api/engine" && method === "PUT") {
    state.engine = { ...defaultEngine, ...state.engine, ...body, enabled: Boolean(body.enabled ?? state.engine.enabled) } as EngineConfig;
    saveLocal(state);
    scheduleEngine();
    emitLocal("engine", state.engine);
    return { ...state.engine, running: engineRunning } as T;
  }
  if (pathname === "/api/engine/fire" && method === "POST") {
    return (await generateAutomaticSale({
      productId: body.productId ? String(body.productId) : undefined,
      customGrossCents: body.customGrossCents ? Number(body.customGrossCents) : undefined,
      forceApproved: body.forceApproved !== false,
      method: body.method === "card" || body.method === "boleto" || body.method === "pix" ? body.method : undefined,
    })) as T;
  }
  if (pathname === "/api/engine/burst" && method === "POST") {
    const count = Math.min(20, Math.max(1, Number(body.count || 5)));
    const sales = [];
    for (let i = 0; i < count; i++) {
      sales.push(
        await generateAutomaticSale({
          productId: body.productId ? String(body.productId) : undefined,
          customGrossCents: body.customGrossCents ? Number(body.customGrossCents) : undefined,
          forceApproved: true,
          method: body.method === "card" || body.method === "boleto" || body.method === "pix" ? body.method : undefined,
        }),
      );
    }
    return sales as T;
  }

  if (pathname === "/api/webhooks" && method === "GET") {
    return { items: state.webhooks, logs: state.webhookLogs, pixels: state.pixels } as T;
  }
  if (pathname === "/api/webhooks" && method === "POST") {
    const url = String(body.url || "");
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("invalid");
    } catch {
      fail("Informe uma URL http ou https válida");
    }
    const row = {
      id: newId(),
      name: String(body.name || "Webhook"),
      url,
      events: JSON.stringify(body.events || ["sale.approved"]),
      active: 1,
      createdAt: nowIso(),
    };
    state.webhooks.push(row);
    saveLocal(state);
    return row as T;
  }
  const hookMatch = pathname.match(/^\/api\/webhooks\/([^/]+)$/);
  if (hookMatch && method === "PUT") {
    const hook = state.webhooks.find((h) => h.id === hookMatch[1]);
    if (!hook) fail("Webhook não encontrado", 404);
    hook.name = body.name != null ? String(body.name) : hook.name;
    hook.url = body.url != null ? String(body.url) : hook.url;
    hook.events = body.events ? JSON.stringify(body.events) : hook.events;
    hook.active = body.active === undefined ? hook.active : body.active ? 1 : 0;
    saveLocal(state);
    return hook as T;
  }
  if (hookMatch && method === "DELETE") {
    state.webhooks = state.webhooks.filter((h) => h.id !== hookMatch[1]);
    saveLocal(state);
    return { ok: true } as T;
  }
  const hookTest = pathname.match(/^\/api\/webhooks\/([^/]+)\/test$/);
  if (hookTest && method === "POST") {
    const hook = state.webhooks.find((h) => h.id === hookTest[1]);
    if (!hook) fail("Webhook não encontrado", 404);
    const log = {
      id: newId(),
      webhookId: hook.id,
      event: "sale.approved",
      status: 0,
      response: "Modo local: o disparo fica registrado no aparelho.",
      createdAt: nowIso(),
    };
    state.webhookLogs.unshift(log);
    saveLocal(state);
    return log as T;
  }

  if (pathname === "/api/pixels" && method === "PUT") {
    state.pixels = {
      meta: String(body.meta || ""),
      google: String(body.google || ""),
      tiktok: String(body.tiktok || ""),
    };
    saveLocal(state);
    return state.pixels as T;
  }

  if (pathname === "/api/settings") {
    return { engine: state.engine, pixels: state.pixels, version: "1.1.0" } as T;
  }

  fail(`Rota local não encontrada: ${pathname}`, 404);
}

export function localSessionUser() {
  const state = loadLocal();
  const user = state.users.find((u) => u.id === state.sessionUserId);
  if (!user) return null;
  const { passwordHash: _, ...safe } = user;
  return safe;
}

export function persistLocalModeFlag(enabled: boolean): void {
  if (enabled) localStorage.setItem("kvant_backend", "local");
  else localStorage.removeItem("kvant_backend");
}

export function isLocalModeFlag(): boolean {
  return localStorage.getItem("kvant_backend") === "local";
}


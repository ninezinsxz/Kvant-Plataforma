import type { Coupon, EngineConfig, FakeProduct, NotificationItem, Product, Sale, UserAccount } from "../types";
import { nowIso, uid } from "./money";

export type LocalCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  document: string;
  createdAt: string;
};

export type LocalWithdrawal = {
  id: string;
  pixKey: string;
  amountCents: number;
  status: string;
  createdAt: string;
};

export type LocalWebhook = {
  id: string;
  name: string;
  url: string;
  events: string;
  active: number;
  createdAt: string;
};

export type LocalWebhookLog = {
  id: string;
  webhookId: string;
  event: string;
  status: number;
  response: string | null;
  createdAt: string;
};

export type LocalUser = UserAccount & { passwordHash: string };

export type LocalState = {
  version: 1;
  users: LocalUser[];
  sessionUserId: string | null;
  products: Product[];
  fakeProducts: FakeProduct[];
  coupons: Coupon[];
  customers: LocalCustomer[];
  sales: Sale[];
  notifications: NotificationItem[];
  withdrawals: LocalWithdrawal[];
  webhooks: LocalWebhook[];
  webhookLogs: LocalWebhookLog[];
  engine: EngineConfig;
  pixels: { meta: string; google: string; tiktok: string };
};

const KEY = "kvant_local_db_v1";

export const defaultEngine: EngineConfig = {
  enabled: false,
  intervalMode: "fixed",
  intervalMs: 15000,
  intervalMinMs: 5000,
  intervalMaxMs: 30000,
  productIds: [],
  pctPix: 70,
  pctCard: 25,
  pctBoleto: 5,
  approvalRate: 100,
};

function emptyState(): LocalState {
  return {
    version: 1,
    users: [],
    sessionUserId: null,
    products: [],
    fakeProducts: [],
    coupons: [],
    customers: [],
    sales: [],
    notifications: [],
    withdrawals: [],
    webhooks: [],
    webhookLogs: [],
    engine: { ...defaultEngine },
    pixels: { meta: "", google: "", tiktok: "" },
  };
}

export function loadLocal(): LocalState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<LocalState>;
    return {
      ...emptyState(),
      ...parsed,
      engine: { ...defaultEngine, ...(parsed.engine || {}) },
      pixels: { meta: "", google: "", tiktok: "", ...(parsed.pixels || {}) },
      products: parsed.products || [],
      fakeProducts: parsed.fakeProducts || [],
      sales: parsed.sales || [],
      notifications: parsed.notifications || [],
      users: parsed.users || [],
    };
  } catch {
    return emptyState();
  }
}

export function saveLocal(state: LocalState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function updateLocal(mutator: (state: LocalState) => void): LocalState {
  const state = loadLocal();
  mutator(state);
  saveLocal(state);
  return state;
}

export function resetDashboardData(state: LocalState): void {
  state.sales = [];
  state.notifications = [];
  state.customers = [];
  state.withdrawals = [];
}

export function ensureProductFromFake(state: LocalState, fake: FakeProduct): Product {
  const existing = state.products.find((p) => p.id === fake.id);
  if (existing) {
    existing.name = fake.name;
    existing.description = fake.description;
    existing.priceCents = fake.priceCents;
    existing.category = fake.category;
    return existing;
  }
  const product: Product = {
    id: fake.id,
    slug: `fake-${fake.id.slice(0, 8)}`,
    name: fake.name,
    description: fake.description,
    priceCents: fake.priceCents,
    comparePriceCents: null,
    imageUrl: "",
    category: fake.category || "Notificação",
    checkoutColor: "#34d399",
    orderBumpProductId: null,
    orderBumpPriceCents: null,
    upsellProductId: null,
    active: 1,
    createdAt: nowIso(),
    coupons: [],
  };
  state.products.push(product);
  return product;
}

export function newId(): string {
  return uid();
}

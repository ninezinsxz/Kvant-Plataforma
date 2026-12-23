import { eq } from "drizzle-orm";
import { db, schema } from "./db.ts";
import { getEngine, saveEngine, type EngineConfig } from "./settings.ts";
import { createSale, pickMethod, randomBuyer } from "./sales.ts";
import { broadcast } from "./sse.ts";

let timer: NodeJS.Timeout | null = null;
let running = false;

function fakeProducts() {
  return db.select().from(schema.fakeProducts).all();
}

function activeProducts() {
  return db.select().from(schema.products).all().filter((p) => p.active === 1);
}

function pickProduct(config: EngineConfig) {
  const fakes = fakeProducts();
  if (fakes.length) {
    const selected = config.productIds.length ? fakes.filter((p) => config.productIds.includes(p.id)) : fakes;
    const pool = selected.length ? selected : fakes;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const products = activeProducts();
  if (products.length === 0) return null;
  const selected = config.productIds.length
    ? products.filter((p) => config.productIds.includes(p.id))
    : products;
  const pool = selected.length ? selected : products;
  return pool[Math.floor(Math.random() * pool.length)];
}

function nextDelay(config: EngineConfig): number {
  if (config.intervalMode === "random") {
    const min = Math.max(2000, config.intervalMinMs);
    const max = Math.max(min, config.intervalMaxMs);
    return Math.floor(min + Math.random() * (max - min));
  }
  return Math.max(2000, config.intervalMs);
}

export async function generateAutomaticSale(options?: {
  productId?: string;
  customGrossCents?: number;
  forceApproved?: boolean;
  method?: "pix" | "card" | "boleto";
}) {
  const config = getEngine();
  const product = options?.productId
    ? db.select().from(schema.fakeProducts).where(eq(schema.fakeProducts.id, options.productId)).get() ||
      db.select().from(schema.products).where(eq(schema.products.id, options.productId)).get()
    : pickProduct(config);
  if (!product) throw new Error("Cadastre um produto para notificação antes de gerar a venda");

  const method = options?.method || pickMethod(config.pctPix, config.pctCard, config.pctBoleto);
  const approvedChance = options?.forceApproved ? 100 : config.approvalRate;
  let status: "approved" | "pending_pix" | "pending_boleto" = "approved";
  if (method === "pix" && Math.random() * 100 > approvedChance) status = "pending_pix";
  if (method === "boleto" && Math.random() * 100 > approvedChance) status = "pending_boleto";
  if (method === "card") status = "approved";
  if (method === "boleto" && status !== "pending_boleto") status = "approved";

  const sale = await createSale({
    productId: product.id,
    customer: randomBuyer(),
    method,
    origin: "automatic",
    status,
    grossCents: options?.customGrossCents ?? product.priceCents,
    netCents: "netCents" in product ? product.netCents : null,
  });
  broadcast("engine", { lastSaleId: sale.id, at: sale.createdAt });
  return sale;
}

export async function burstSales(
  count: number,
  productId?: string,
  customGrossCents?: number,
  method?: "pix" | "card" | "boleto",
) {
  const sales = [];
  const total = Math.min(20, Math.max(1, count));
  for (let i = 0; i < total; i++) {
    sales.push(await generateAutomaticSale({ productId, customGrossCents, forceApproved: true, method }));
  }
  return sales;
}

function schedule() {
  if (timer) clearTimeout(timer);
  const config = getEngine();
  if (!config.enabled) {
    running = false;
    broadcast("engine", { enabled: false });
    return;
  }
  running = true;
  timer = setTimeout(async () => {
    try {
      if (getEngine().enabled) await generateAutomaticSale();
    } catch (error) {
      console.error("Motor automático:", error);
    } finally {
      schedule();
    }
  }, nextDelay(config));
}

export function startEngineLoop() {
  schedule();
}

export function updateEngine(config: EngineConfig) {
  const saved = saveEngine(config);
  schedule();
  broadcast("engine", saved);
  return saved;
}

export function engineState() {
  return { ...getEngine(), running };
}

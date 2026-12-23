import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { v4 as uuid } from "uuid";
import { db, schema } from "./db.ts";
import { seedIfNeeded } from "./seed.ts";
import { addSseClient, removeSseClient, sseCount } from "./sse.ts";
import { dashboard, financeSnapshot, type Period } from "./dashboard.ts";
import { approveSale, createSale, refundSale, serializeSale } from "./sales.ts";
import { burstSales, engineState, generateAutomaticSale, startEngineLoop, updateEngine } from "./engine.ts";
import { getEngine, getPixels, savePixels } from "./settings.ts";
import { netFromGross, nowIso, slugify } from "./money.ts";
import { createHash, randomBytes } from "node:crypto";
import { deliver, getWebhook, listWebhookLogs } from "./webhooks.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "0.0.0.0";

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: "2mb" }));

function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] : value ?? "";
}

function asyncHandler(
  fn: (req: express.Request, res: express.Response) => Promise<unknown> | unknown,
) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, name: "Kvant", sseClients: sseCount() });
});

function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

function publicUser(user: typeof schema.users.$inferSelect) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone ?? "", createdAt: user.createdAt };
}

app.post("/api/auth/register", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const phone = String(req.body?.phone || "").trim();
  if (!name || !email || password.length < 6) {
    return res.status(400).json({ error: "Informe nome, e-mail e senha com pelo menos 6 caracteres" });
  }
  const exists = db.select().from(schema.users).all().some((user) => user.email === email);
  if (exists) return res.status(400).json({ error: "Este e-mail já está cadastrado" });
  const user = {
    id: uuid(),
    name,
    email,
    phone,
    passwordHash: hashPassword(password),
    createdAt: nowIso(),
  };
  db.insert(schema.users).values(user).run();
  const token = randomBytes(24).toString("hex");
  db.insert(schema.sessions).values({ token, userId: user.id, createdAt: nowIso() }).run();
  res.status(201).json({ token, user: publicUser(user) });
});

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const user = db.select().from(schema.users).all().find((item) => item.email === email);
  if (!user || user.passwordHash !== hashPassword(password)) {
    return res.status(401).json({ error: "E-mail ou senha inválidos" });
  }
  const token = randomBytes(24).toString("hex");
  db.insert(schema.sessions).values({ token, userId: user.id, createdAt: nowIso() }).run();
  res.json({ token, user: publicUser(user) });
});

app.get("/api/auth/me", (req, res) => {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const session = token ? db.select().from(schema.sessions).where(eq(schema.sessions.token, token)).get() : null;
  const user = session ? db.select().from(schema.users).where(eq(schema.users.id, session.userId)).get() : null;
  if (!user) return res.status(401).json({ error: "Sessão expirada" });
  res.json({ user: publicUser(user) });
});

app.post("/api/auth/logout", (req, res) => {
  const token = String(req.headers.authorization || req.body?.token || "").replace(/^Bearer\s+/i, "");
  if (token) db.delete(schema.sessions).where(eq(schema.sessions.token, token)).run();
  res.json({ ok: true });
});

app.get("/api/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  res.write(`event: hello\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  const id = addSseClient(res);
  req.on("close", () => removeSseClient(id));
});

app.get("/api/dashboard", (req, res) => {
  const period = (String(req.query.period || "7d") as Period) || "7d";
  const productId = req.query.productId ? String(req.query.productId) : undefined;
  res.json(dashboard(["today", "7d", "30d", "all"].includes(period) ? period : "7d", productId));
});

app.post("/api/dashboard/reset", (_req, res) => {
  db.delete(schema.sales).run();
  db.delete(schema.notifications).run();
  db.delete(schema.customers).run();
  db.delete(schema.withdrawals).run();
  res.json({ ok: true });
});

app.get("/api/fake-products", (_req, res) => {
  res.json(db.select().from(schema.fakeProducts).all());
});

app.post("/api/fake-products", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const priceCents = Number(req.body?.priceCents || 0);
  if (!name || priceCents <= 0) return res.status(400).json({ error: "Informe nome e valor do produto" });
  const row = {
    id: uuid(),
    name,
    description: String(req.body?.description || ""),
    category: String(req.body?.category || "Infoproduto"),
    priceCents,
    netCents: req.body?.netCents != null ? Number(req.body.netCents) : netFromGross(priceCents).netCents,
    createdAt: nowIso(),
  };
  db.insert(schema.fakeProducts).values(row).run();
  res.status(201).json(row);
});

app.put("/api/fake-products/:id", (req, res) => {
  const id = param(req.params.id);
  const current = db.select().from(schema.fakeProducts).where(eq(schema.fakeProducts.id, id)).get();
  if (!current) return res.status(404).json({ error: "Produto não encontrado" });
  const next = {
    name: req.body?.name != null ? String(req.body.name) : current.name,
    description: req.body?.description != null ? String(req.body.description) : current.description,
    category: req.body?.category != null ? String(req.body.category) : current.category,
    priceCents: req.body?.priceCents != null ? Number(req.body.priceCents) : current.priceCents,
    netCents: req.body?.netCents != null ? Number(req.body.netCents) : current.netCents,
  };
  db.update(schema.fakeProducts).set(next).where(eq(schema.fakeProducts.id, id)).run();
  res.json({ ...current, ...next });
});

app.delete("/api/fake-products/:id", (req, res) => {
  db.delete(schema.fakeProducts).where(eq(schema.fakeProducts.id, param(req.params.id))).run();
  res.json({ ok: true });
});

app.get("/api/products", (_req, res) => {
  const products = db.select().from(schema.products).all();
  const coupons = db.select().from(schema.coupons).all();
  res.json(
    products.map((product) => ({
      ...product,
      coupons: coupons.filter((c) => !c.productId || c.productId === product.id),
    })),
  );
});

app.get("/api/products/:id", (req, res) => {
  const product = db.select().from(schema.products).where(eq(schema.products.id, param(req.params.id))).get();
  if (!product) return res.status(404).json({ error: "Produto não encontrado" });
  const coupons = db
    .select()
    .from(schema.coupons)
    .all()
    .filter((c) => !c.productId || c.productId === product.id);
  res.json({ ...product, coupons });
});

app.post("/api/products", (req, res) => {
  const body = req.body ?? {};
  if (!body.name || !body.priceCents) return res.status(400).json({ error: "Nome e preço são obrigatórios" });
  let slug = slugify(body.slug || body.name);
  const existing = db.select().from(schema.products).all().some((p) => p.slug === slug);
  if (existing) slug = `${slug}-${Math.floor(Math.random() * 90 + 10)}`;
  const id = uuid();
  db.insert(schema.products)
    .values({
      id,
      slug,
      name: String(body.name),
      description: String(body.description || ""),
      priceCents: Number(body.priceCents),
      comparePriceCents: body.comparePriceCents ? Number(body.comparePriceCents) : null,
      imageUrl: String(body.imageUrl || ""),
      category: String(body.category || "Geral"),
      checkoutColor: String(body.checkoutColor || "#34d399"),
      orderBumpProductId: body.orderBumpProductId || null,
      orderBumpPriceCents: body.orderBumpPriceCents ? Number(body.orderBumpPriceCents) : null,
      upsellProductId: body.upsellProductId || null,
      active: body.active === 0 ? 0 : 1,
      createdAt: nowIso(),
    })
    .run();
  if (Array.isArray(body.coupons)) {
    for (const coupon of body.coupons) {
      if (!coupon.code) continue;
      db.insert(schema.coupons)
        .values({
          id: uuid(),
          productId: id,
          code: String(coupon.code).toUpperCase(),
          discountType: coupon.discountType === "fixed" ? "fixed" : "percent",
          discountValue: Number(coupon.discountValue || 0),
          active: 1,
        })
        .run();
    }
  }
  res.status(201).json(db.select().from(schema.products).where(eq(schema.products.id, id)).get());
});

app.put("/api/products/:id", (req, res) => {
  const id = param(req.params.id);
  const current = db.select().from(schema.products).where(eq(schema.products.id, id)).get();
  if (!current) return res.status(404).json({ error: "Produto não encontrado" });
  const body = req.body ?? {};
  db.update(schema.products)
    .set({
      name: body.name ?? current.name,
      slug: body.slug ? slugify(body.slug) : current.slug,
      description: body.description ?? current.description,
      priceCents: body.priceCents != null ? Number(body.priceCents) : current.priceCents,
      comparePriceCents: body.comparePriceCents != null ? Number(body.comparePriceCents) : current.comparePriceCents,
      imageUrl: body.imageUrl ?? current.imageUrl,
      category: body.category ?? current.category,
      checkoutColor: body.checkoutColor ?? current.checkoutColor,
      orderBumpProductId: body.orderBumpProductId === undefined ? current.orderBumpProductId : body.orderBumpProductId,
      orderBumpPriceCents:
        body.orderBumpPriceCents === undefined ? current.orderBumpPriceCents : Number(body.orderBumpPriceCents) || null,
      upsellProductId: body.upsellProductId === undefined ? current.upsellProductId : body.upsellProductId,
      active: body.active === undefined ? current.active : body.active ? 1 : 0,
    })
    .where(eq(schema.products.id, id))
    .run();
  if (Array.isArray(body.coupons)) {
    const old = db.select().from(schema.coupons).all().filter((c) => c.productId === id);
    for (const coupon of old) db.delete(schema.coupons).where(eq(schema.coupons.id, coupon.id)).run();
    for (const coupon of body.coupons) {
      if (!coupon.code) continue;
      db.insert(schema.coupons)
        .values({
          id: uuid(),
          productId: id,
          code: String(coupon.code).toUpperCase(),
          discountType: coupon.discountType === "fixed" ? "fixed" : "percent",
          discountValue: Number(coupon.discountValue || 0),
          active: 1,
        })
        .run();
    }
  }
  res.json(db.select().from(schema.products).where(eq(schema.products.id, id)).get());
});

app.delete("/api/products/:id", (req, res) => {
  const id = param(req.params.id);
  db.delete(schema.products).where(eq(schema.products.id, id)).run();
  res.json({ ok: true });
});

app.get("/api/checkout/:slug", asyncHandler(async (req, res) => {
  const product = db.select().from(schema.products).where(eq(schema.products.slug, param(req.params.slug))).get();
  if (!product || product.active !== 1) return res.status(404).json({ error: "Checkout indisponível" });
  const bump = product.orderBumpProductId
    ? db.select().from(schema.products).where(eq(schema.products.id, product.orderBumpProductId)).get()
    : null;
  const upsell = product.upsellProductId
    ? db.select().from(schema.products).where(eq(schema.products.id, product.upsellProductId)).get()
    : null;
  res.json({ product, bump, upsell, pixels: getPixels() });
}));

app.post("/api/checkout/:slug/coupon", (req, res) => {
  const product = db.select().from(schema.products).where(eq(schema.products.slug, param(req.params.slug))).get();
  if (!product) return res.status(404).json({ error: "Produto não encontrado" });
  const code = String(req.body?.code || "").toUpperCase();
  const coupon = db
    .select()
    .from(schema.coupons)
    .all()
    .find((c) => c.active === 1 && c.code === code && (!c.productId || c.productId === product.id));
  if (!coupon) return res.status(404).json({ error: "Cupom inválido" });
  res.json(coupon);
});

app.post("/api/checkout/:slug", asyncHandler(async (req, res) => {
  const product = db.select().from(schema.products).where(eq(schema.products.slug, param(req.params.slug))).get();
  if (!product || product.active !== 1) return res.status(404).json({ error: "Checkout indisponível" });
  const body = req.body ?? {};
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim();
  if (!name || !email) return res.status(400).json({ error: "Informe nome e e-mail" });

  const method = body.method === "card" || body.method === "boleto" ? body.method : "pix";
  let gross = product.priceCents;
  let bumpCents = 0;
  if (body.includeBump && product.orderBumpProductId && product.orderBumpPriceCents) {
    bumpCents = product.orderBumpPriceCents;
    gross += bumpCents;
  }
  let couponCode: string | null = null;
  if (body.couponCode) {
    const coupon = db
      .select()
      .from(schema.coupons)
      .all()
      .find(
        (c) =>
          c.active === 1 &&
          c.code === String(body.couponCode).toUpperCase() &&
          (!c.productId || c.productId === product.id),
      );
    if (coupon) {
      couponCode = coupon.code;
      if (coupon.discountType === "percent") gross = Math.round(gross * (1 - coupon.discountValue / 100));
      else gross = Math.max(100, gross - coupon.discountValue);
    }
  }

  const status = method === "pix" ? "pending_pix" : method === "boleto" ? "pending_boleto" : "approved";
  const sale = await createSale({
    productId: product.id,
    customer: {
      name,
      email,
      phone: String(body.phone || ""),
      document: String(body.document || ""),
    },
    method,
    origin: "checkout",
    status,
    grossCents: gross,
    bumpCents,
    couponCode,
    installments: method === "card" ? Math.min(12, Math.max(1, Number(body.installments || 1))) : 1,
  });

  const qrDataUrl = sale.pixCode ? await QRCode.toDataURL(sale.pixCode, { margin: 1, width: 280 }) : null;
  res.status(201).json({ sale, qrDataUrl });
}));

app.post("/api/sales/:id/approve-pix", asyncHandler(async (req, res) => {
  const sale = await approveSale(param(req.params.id));
  res.json(sale);
}));

app.post("/api/sales/:id/refund", asyncHandler(async (req, res) => {
  const sale = await refundSale(param(req.params.id));
  res.json(sale);
}));

app.get("/api/sales", (req, res) => {
  const q = String(req.query.q || "").toLowerCase();
  const status = String(req.query.status || "");
  const method = String(req.query.method || "");
  const origin = String(req.query.origin || "");
  const productId = String(req.query.productId || "");
  let rows = db.select().from(schema.sales).all().map(serializeSale);
  if (status) rows = rows.filter((s) => s.status === status);
  if (method) rows = rows.filter((s) => s.method === method);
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
  res.json(rows);
});

app.get("/api/sales/:id", asyncHandler(async (req, res) => {
  const sale = db.select().from(schema.sales).where(eq(schema.sales.id, param(req.params.id))).get();
  if (!sale) return res.status(404).json({ error: "Venda não encontrada" });
  const serialized = serializeSale(sale);
  const qrDataUrl = serialized.pixCode ? await QRCode.toDataURL(serialized.pixCode, { margin: 1, width: 240 }) : null;
  const product = db.select().from(schema.products).where(eq(schema.products.id, sale.productId)).get();
  const upsell = product?.upsellProductId
    ? db.select().from(schema.products).where(eq(schema.products.id, product.upsellProductId)).get()
    : null;
  res.json({ ...serialized, qrDataUrl, upsell });
}));

app.post("/api/sales/clear-automatic", (_req, res) => {
  const autos = db.select().from(schema.sales).all().filter((s) => s.origin === "automatic");
  for (const sale of autos) {
    db.delete(schema.sales).where(eq(schema.sales.id, sale.id)).run();
    const notes = db.select().from(schema.notifications).all().filter((n) => n.saleId === sale.id);
    for (const note of notes) db.delete(schema.notifications).where(eq(schema.notifications.id, note.id)).run();
  }
  res.json({ ok: true, removed: autos.length });
});

app.get("/api/customers", (_req, res) => {
  const customers = db.select().from(schema.customers).all();
  const sales = db.select().from(schema.sales).all();
  res.json(
    customers
      .map((customer) => {
        const own = sales.filter((s) => s.customerId === customer.id);
        const approved = own.filter((s) => s.status === "approved");
        return {
          ...customer,
          salesCount: own.length,
          approvedCount: approved.length,
          spentCents: approved.reduce((sum, s) => sum + s.grossCents, 0),
          lastSaleAt: own.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.createdAt ?? customer.createdAt,
        };
      })
      .sort((a, b) => b.lastSaleAt.localeCompare(a.lastSaleAt)),
  );
});

app.get("/api/finance", (_req, res) => {
  res.json({
    ...financeSnapshot(),
    withdrawals: db
      .select()
      .from(schema.withdrawals)
      .all()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
});

app.post("/api/withdrawals", (req, res) => {
  const pixKey = String(req.body?.pixKey || "").trim();
  const amountCents = Number(req.body?.amountCents || 0);
  const finance = financeSnapshot();
  if (!pixKey) return res.status(400).json({ error: "Informe a chave Pix" });
  if (amountCents < 100) return res.status(400).json({ error: "Valor mínimo de R$ 1,00" });
  if (amountCents > finance.availableCents) return res.status(400).json({ error: "Saldo disponível insuficiente" });
  const row = {
    id: uuid(),
    pixKey,
    amountCents,
    status: "paid",
    createdAt: nowIso(),
  };
  db.insert(schema.withdrawals).values(row).run();
  res.status(201).json({ withdrawal: row, finance: financeSnapshot() });
});

app.get("/api/notifications", (_req, res) => {
  const rows = db
    .select()
    .from(schema.notifications)
    .all()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({
    unread: rows.filter((n) => n.read === 0).length,
    items: rows.slice(0, 100),
  });
});

app.post("/api/notifications/read", (_req, res) => {
  const rows = db.select().from(schema.notifications).all();
  for (const row of rows) {
    if (row.read === 0) db.update(schema.notifications).set({ read: 1 }).where(eq(schema.notifications.id, row.id)).run();
  }
  res.json({ ok: true });
});

app.get("/api/engine", (_req, res) => {
  res.json(engineState());
});

app.put("/api/engine", (req, res) => {
  const current = getEngine();
  res.json(updateEngine({ ...current, ...req.body }));
});

app.post("/api/engine/fire", asyncHandler(async (req, res) => {
  const sale = await generateAutomaticSale({
    productId: req.body?.productId,
    customGrossCents: req.body?.customGrossCents ? Number(req.body.customGrossCents) : undefined,
    forceApproved: Boolean(req.body?.forceApproved),
    method: req.body?.method === "card" || req.body?.method === "boleto" || req.body?.method === "pix" ? req.body.method : undefined,
  });
  res.json(sale);
}));

app.post("/api/engine/burst", asyncHandler(async (req, res) => {
  const sales = await burstSales(
    Number(req.body?.count || 5),
    req.body?.productId,
    req.body?.customGrossCents,
    req.body?.method === "card" || req.body?.method === "boleto" || req.body?.method === "pix" ? req.body.method : undefined,
  );
  res.json(sales);
}));

app.get("/api/webhooks", (_req, res) => {
  res.json({
    items: db.select().from(schema.webhooks).all(),
    logs: listWebhookLogs(),
    pixels: getPixels(),
  });
});

app.post("/api/webhooks", (req, res) => {
  const url = String(req.body?.url || "");
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("invalid");
  } catch {
    return res.status(400).json({ error: "Informe uma URL http ou https válida" });
  }
  const row = {
    id: uuid(),
    name: String(req.body?.name || "Webhook"),
    url,
    events: JSON.stringify(req.body?.events || ["sale.approved"]),
    active: 1,
    createdAt: nowIso(),
  };
  db.insert(schema.webhooks).values(row).run();
  res.status(201).json(row);
});

app.put("/api/webhooks/:id", (req, res) => {
  const id = param(req.params.id);
  const current = getWebhook(id);
  if (!current) return res.status(404).json({ error: "Webhook não encontrado" });
  db.update(schema.webhooks)
    .set({
      name: req.body?.name ?? current.name,
      url: req.body?.url ?? current.url,
      events: req.body?.events ? JSON.stringify(req.body.events) : current.events,
      active: req.body?.active === undefined ? current.active : req.body.active ? 1 : 0,
    })
    .where(eq(schema.webhooks.id, id))
    .run();
  res.json(getWebhook(id));
});

app.delete("/api/webhooks/:id", (req, res) => {
  db.delete(schema.webhooks).where(eq(schema.webhooks.id, param(req.params.id))).run();
  res.json({ ok: true });
});

app.post("/api/webhooks/:id/test", asyncHandler(async (req, res) => {
  const hook = getWebhook(param(req.params.id));
  if (!hook) return res.status(404).json({ error: "Webhook não encontrado" });
  const result = await deliver(hook.id, hook.url, "sale.approved", {
    test: true,
    message: "Disparo de teste da Kvant",
  });
  res.json(result);
}));

app.put("/api/pixels", (req, res) => {
  res.json(
    savePixels({
      meta: String(req.body?.meta || ""),
      google: String(req.body?.google || ""),
      tiktok: String(req.body?.tiktok || ""),
    }),
  );
});

app.get("/api/settings", (_req, res) => {
  res.json({
    engine: getEngine(),
    pixels: getPixels(),
    version: "1.0.0",
  });
});

const distDir = path.resolve(__dirname, "../dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = error instanceof Error ? error.message : "Erro interno";
  res.status(400).json({ error: message });
});

export async function startServer() {
  await seedIfNeeded();
  startEngineLoop();
  await new Promise<void>((resolve) => {
    app.listen(PORT, HOST, () => {
      console.log(`Kvant disponível em http://127.0.0.1:${PORT}`);
      resolve();
    });
  });
  return { app, port: PORT };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect || process.env.KVANT_AUTOSTART === "1") {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

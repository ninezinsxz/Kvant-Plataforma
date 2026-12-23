import { eq } from "drizzle-orm";
import { v4 as uuid } from "uuid";
import { db, schema } from "./db.ts";
import { boletoCode, netFromGross, nowIso, pixPayload } from "./money.ts";
import { broadcast } from "./sse.ts";
import { dispatchWebhooks } from "./webhooks.ts";

export type SaleMethod = "pix" | "card" | "boleto";
export type SaleStatus = "approved" | "pending_pix" | "pending_boleto" | "refunded";
export type SaleOrigin = "checkout" | "automatic";

const FIRST = [
  "Ana", "Bruno", "Camila", "Diego", "Elena", "Felipe", "Giovana", "Henrique", "Isabela", "João",
  "Karina", "Lucas", "Marina", "Nicolas", "Olívia", "Paulo", "Queila", "Rafael", "Sofia", "Thiago",
  "Ursula", "Vitor", "Wendy", "Yasmin", "Caio", "Larissa", "Mateus", "Beatriz", "Gustavo", "Helena",
];
const LAST = [
  "Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira", "Lima", "Gomes",
  "Costa", "Ribeiro", "Martins", "Carvalho", "Rocha", "Almeida", "Nascimento", "Araújo", "Melo", "Barbosa",
];

export function randomBuyer() {
  const name = `${FIRST[Math.floor(Math.random() * FIRST.length)]} ${LAST[Math.floor(Math.random() * LAST.length)]}`;
  const email = `${name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, ".")}${Math.floor(Math.random() * 90 + 10)}@email.com`;
  const phone = `119${Math.floor(10000000 + Math.random() * 89999999)}`;
  return { name, email, phone, document: "" };
}

export function serializeSale(sale: typeof schema.sales.$inferSelect) {
  const product = db.select().from(schema.products).where(eq(schema.products.id, sale.productId)).get();
  const fake = db.select().from(schema.fakeProducts).where(eq(schema.fakeProducts.id, sale.productId)).get();
  const customer = db.select().from(schema.customers).where(eq(schema.customers.id, sale.customerId)).get();
  return {
    ...sale,
    productName: product?.name ?? fake?.name ?? "Produto",
    productSlug: product?.slug ?? "",
    checkoutColor: product?.checkoutColor ?? "#34d399",
    customerName: customer?.name ?? "Cliente",
    customerEmail: customer?.email ?? "",
    customerPhone: customer?.phone ?? "",
    customerDocument: customer?.document ?? "",
  };
}

function upsertCustomer(input: { name: string; email: string; phone?: string; document?: string }) {
  const existing = db
    .select()
    .from(schema.customers)
    .all()
    .find((c) => c.email.toLowerCase() === input.email.toLowerCase());
  if (existing) {
    db.update(schema.customers)
      .set({
        name: input.name,
        phone: input.phone ?? existing.phone,
        document: input.document ?? existing.document,
      })
      .where(eq(schema.customers.id, existing.id))
      .run();
    return existing.id;
  }
  const id = uuid();
  db.insert(schema.customers)
    .values({
      id,
      name: input.name,
      email: input.email,
      phone: input.phone ?? "",
      document: input.document ?? "",
      createdAt: nowIso(),
    })
    .run();
  return id;
}

function pushNotification(saleId: string, title: string, body: string, type: string) {
  const row = {
    id: uuid(),
    saleId,
    title,
    body,
    type,
    read: 0,
    createdAt: nowIso(),
  };
  db.insert(schema.notifications).values(row).run();
  broadcast("notification", row);
  return row;
}

export async function createSale(input: {
  productId: string;
  customer: { name: string; email: string; phone?: string; document?: string };
  method: SaleMethod;
  origin: SaleOrigin;
  status: SaleStatus;
  grossCents: number;
  netCents?: number | null;
  bumpCents?: number;
  couponCode?: string | null;
  installments?: number;
  createdAt?: string;
  silent?: boolean;
}) {
  const product = db.select().from(schema.products).where(eq(schema.products.id, input.productId)).get();
  const fake = db.select().from(schema.fakeProducts).where(eq(schema.fakeProducts.id, input.productId)).get();
  if (!product && !fake) throw new Error("Produto não encontrado");

  const computed = netFromGross(input.grossCents);
  const netCents = input.netCents != null ? Math.max(0, Math.min(input.grossCents, input.netCents)) : fake?.netCents ?? computed.netCents;
  const feeCents = Math.max(0, input.grossCents - netCents);
  const customerId = upsertCustomer(input.customer);
  const id = uuid();
  const createdAt = input.createdAt ?? nowIso();
  const approved = input.status === "approved";
  const pixCode = input.method === "pix" ? pixPayload(input.grossCents, id) : null;
  const boleto = input.method === "boleto" ? boletoCode() : null;

  db.insert(schema.sales)
    .values({
      id,
      productId: product?.id ?? fake!.id,
      customerId,
      status: input.status,
      method: input.method,
      origin: input.origin,
      grossCents: input.grossCents,
      feeCents,
      netCents,
      bumpCents: input.bumpCents ?? 0,
      couponCode: input.couponCode ?? null,
      installments: input.installments ?? 1,
      pixCode,
      boletoCode: boleto,
      createdAt,
      approvedAt: approved ? createdAt : null,
      refundedAt: null,
    })
    .run();

  const sale = serializeSale(db.select().from(schema.sales).where(eq(schema.sales.id, id)).get()!);

  if (!input.silent) {
    if (sale.status === "approved") {
      pushNotification(
        sale.id,
        "Venda aprovada!",
        `${formatMoney(sale.netCents)} · ${sale.productName}`,
        "sale.approved",
      );
      await dispatchWebhooks("sale.approved", sale);
    } else if (sale.status === "pending_pix") {
      pushNotification(
        sale.id,
        "Pix gerado!",
        `${formatMoney(sale.grossCents)} · ${sale.productName}`,
        "pix.generated",
      );
      await dispatchWebhooks("pix.generated", sale);
    } else {
      pushNotification(
        sale.id,
        "Boleto gerado",
        `${formatMoney(sale.grossCents)} · ${sale.productName}`,
        "boleto.generated",
      );
    }
    broadcast("sale", sale);
  }

  return sale;
}

export async function approveSale(id: string) {
  const sale = db.select().from(schema.sales).where(eq(schema.sales.id, id)).get();
  if (!sale) throw new Error("Venda não encontrada");
  if (sale.status === "approved") return serializeSale(sale);
  if (sale.status === "refunded") throw new Error("Venda reembolsada");

  const approvedAt = nowIso();
  db.update(schema.sales)
    .set({ status: "approved", approvedAt })
    .where(eq(schema.sales.id, id))
    .run();

  const updated = serializeSale(db.select().from(schema.sales).where(eq(schema.sales.id, id)).get()!);
  pushNotification(
    updated.id,
    "Venda aprovada!",
    `${formatMoney(updated.netCents)} · ${updated.productName}`,
    "sale.approved",
  );
  broadcast("sale", updated);
  await dispatchWebhooks("sale.approved", updated);
  return updated;
}

export async function refundSale(id: string) {
  const sale = db.select().from(schema.sales).where(eq(schema.sales.id, id)).get();
  if (!sale) throw new Error("Venda não encontrada");
  if (sale.status !== "approved") throw new Error("Somente vendas aprovadas podem ser reembolsadas");

  db.update(schema.sales)
    .set({ status: "refunded", refundedAt: nowIso() })
    .where(eq(schema.sales.id, id))
    .run();

  const updated = serializeSale(db.select().from(schema.sales).where(eq(schema.sales.id, id)).get()!);
  pushNotification(
    updated.id,
    "Reembolso realizado",
    `${formatMoney(updated.grossCents)} · ${updated.productName}`,
    "sale.refunded",
  );
  broadcast("sale", updated);
  await dispatchWebhooks("sale.refunded", updated);
  return updated;
}

export function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function pickMethod(pctPix: number, pctCard: number, pctBoleto: number): SaleMethod {
  const total = Math.max(1, pctPix + pctCard + pctBoleto);
  const roll = Math.random() * total;
  if (roll < pctPix) return "pix";
  if (roll < pctPix + pctCard) return "card";
  return "boleto";
}

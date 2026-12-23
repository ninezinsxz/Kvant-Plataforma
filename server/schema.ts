import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  priceCents: integer("price_cents").notNull(),
  comparePriceCents: integer("compare_price_cents"),
  imageUrl: text("image_url"),
  category: text("category").notNull(),
  checkoutColor: text("checkout_color").notNull().default("#34d399"),
  orderBumpProductId: text("order_bump_product_id"),
  orderBumpPriceCents: integer("order_bump_price_cents"),
  upsellProductId: text("upsell_product_id"),
  active: integer("active").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const coupons = sqliteTable("coupons", {
  id: text("id").primaryKey(),
  productId: text("product_id"),
  code: text("code").notNull(),
  discountType: text("discount_type").notNull(),
  discountValue: integer("discount_value").notNull(),
  active: integer("active").notNull().default(1),
});

export const customers = sqliteTable("customers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  document: text("document"),
  createdAt: text("created_at").notNull(),
});

export const sales = sqliteTable("sales", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull(),
  customerId: text("customer_id").notNull(),
  status: text("status").notNull(),
  method: text("method").notNull(),
  origin: text("origin").notNull(),
  grossCents: integer("gross_cents").notNull(),
  feeCents: integer("fee_cents").notNull(),
  netCents: integer("net_cents").notNull(),
  bumpCents: integer("bump_cents").notNull().default(0),
  couponCode: text("coupon_code"),
  installments: integer("installments").notNull().default(1),
  pixCode: text("pix_code"),
  boletoCode: text("boleto_code"),
  createdAt: text("created_at").notNull(),
  approvedAt: text("approved_at"),
  refundedAt: text("refunded_at"),
});

export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  saleId: text("sale_id"),
  title: text("title").notNull(),
  body: text("body").notNull(),
  type: text("type").notNull(),
  read: integer("read").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const withdrawals = sqliteTable("withdrawals", {
  id: text("id").primaryKey(),
  pixKey: text("pix_key").notNull(),
  amountCents: integer("amount_cents").notNull(),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull(),
});

export const webhooks = sqliteTable("webhooks", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  events: text("events").notNull(),
  active: integer("active").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const webhookLogs = sqliteTable("webhook_logs", {
  id: text("id").primaryKey(),
  webhookId: text("webhook_id").notNull(),
  event: text("event").notNull(),
  status: integer("status").notNull(),
  response: text("response"),
  createdAt: text("created_at").notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  userId: text("user_id").notNull(),
  createdAt: text("created_at").notNull(),
});

export const fakeProducts = sqliteTable("fake_products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  priceCents: integer("price_cents").notNull(),
  netCents: integer("net_cents").notNull(),
  createdAt: text("created_at").notNull(),
});

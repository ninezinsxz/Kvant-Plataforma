export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  comparePriceCents: number | null;
  imageUrl: string | null;
  category: string;
  checkoutColor: string;
  orderBumpProductId: string | null;
  orderBumpPriceCents: number | null;
  upsellProductId: string | null;
  active: number;
  createdAt: string;
  coupons?: Coupon[];
};

export type FakeProduct = {
  id: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  netCents: number;
  createdAt: string;
};

export type Coupon = {
  id: string;
  productId: string | null;
  code: string;
  discountType: string;
  discountValue: number;
  active: number;
};

export type Sale = {
  id: string;
  productId: string;
  customerId: string;
  status: string;
  method: string;
  origin: string;
  grossCents: number;
  feeCents: number;
  netCents: number;
  bumpCents: number;
  couponCode: string | null;
  installments: number;
  pixCode: string | null;
  boletoCode: string | null;
  createdAt: string;
  approvedAt: string | null;
  refundedAt: string | null;
  productName: string;
  productSlug: string;
  checkoutColor: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerDocument: string;
  qrDataUrl?: string | null;
  upsell?: Product | null;
};

export type NotificationItem = {
  id: string;
  saleId: string | null;
  title: string;
  body: string;
  type: string;
  read: number;
  createdAt: string;
};

export type EngineConfig = {
  enabled: boolean;
  intervalMode: "fixed" | "random";
  intervalMs: number;
  intervalMinMs: number;
  intervalMaxMs: number;
  productIds: string[];
  pctPix: number;
  pctCard: number;
  pctBoleto: number;
  approvalRate: number;
  running?: boolean;
};

export type DashboardData = {
  kpis: {
    revenueTodayCents: number;
    revenuePeriodCents: number;
    availableCents: number;
    pendingCents: number;
    approvedCount: number;
    pendingPix: number;
    conversionRate: number;
    avgTicketCents: number;
  };
  series: { label: string; valueCents: number }[];
  goal: { currentCents: number; nextTargetCents: number; targets: number[] };
  recentSales: Sale[];
};

export type UserAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
};

export type AuthSession = {
  token: string;
  user: UserAccount;
};

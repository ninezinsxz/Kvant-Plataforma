import { eq } from "drizzle-orm";
import { v4 as uuid } from "uuid";
import { db, schema } from "./db.ts";
import { createSale, randomBuyer } from "./sales.ts";
import { defaultEngine, saveEngine, savePixels, setSetting } from "./settings.ts";
import { nowIso } from "./money.ts";

export async function seedIfNeeded() {
  const count = db.select().from(schema.products).all().length;
  if (count > 0) return;

  const createdAt = nowIso();
  const products = [
    {
      id: uuid(),
      slug: "metodo-kvant-trafego",
      name: "Método Kvant de Tráfego Pago",
      description:
        "O passo a passo para estruturar campanhas de Meta Ads e Google Ads com previsibilidade, criativos vencedores e escala sustentável.",
      priceCents: 29700,
      comparePriceCents: 49700,
      category: "Marketing",
      checkoutColor: "#34d399",
    },
    {
      id: uuid(),
      slug: "copy-alta-conversao",
      name: "Copy de Alta Conversão",
      description:
        "Frameworks de páginas, anúncios e e-mails que transformam atenção em checkout. Inclui 40 modelos prontos em português.",
      priceCents: 19700,
      comparePriceCents: 29700,
      category: "Copywriting",
      checkoutColor: "#22d3ee",
    },
    {
      id: uuid(),
      slug: "mentoria-escala-digital",
      name: "Mentoria Escala Digital",
      description:
        "Acompanhamento intensivo para infoprodutores que querem sair de R$ 10 mil e construir uma operação de R$ 100 mil por mês.",
      priceCents: 99700,
      comparePriceCents: 149700,
      category: "Mentoria",
      checkoutColor: "#a78bfa",
    },
    {
      id: uuid(),
      slug: "pack-criativos-infinitos",
      name: "Pack de Criativos Infinitos",
      description:
        "Mais de 180 peças editáveis para anúncios, stories e páginas de captura, com guia de testes rápidos.",
      priceCents: 6700,
      comparePriceCents: 14700,
      category: "Criativos",
      checkoutColor: "#fbbf24",
    },
  ];

  for (const product of products) {
    db.insert(schema.products)
      .values({
        ...product,
        imageUrl: "",
        orderBumpProductId: null,
        orderBumpPriceCents: null,
        upsellProductId: null,
        active: 1,
        createdAt,
      })
      .run();
  }

  db.update(schema.products)
    .set({
      orderBumpProductId: products[3].id,
      orderBumpPriceCents: 3700,
      upsellProductId: products[1].id,
    })
    .where(eq(schema.products.id, products[0].id))
    .run();

  db.insert(schema.coupons)
    .values([
      {
        id: uuid(),
        productId: products[0].id,
        code: "KVANT10",
        discountType: "percent",
        discountValue: 10,
        active: 1,
      },
      {
        id: uuid(),
        productId: null,
        code: "BEMVINDO",
        discountType: "fixed",
        discountValue: 2000,
        active: 1,
      },
    ])
    .run();

  saveEngine({ ...defaultEngine, enabled: false });
  savePixels({ meta: "", google: "", tiktok: "" });
  setSetting("seeded", "1");

  const methods: Array<"pix" | "card" | "boleto"> = ["pix", "pix", "pix", "card", "card", "boleto"];
  const now = Date.now();

  for (let i = 0; i < 48; i++) {
    const product = products[i % products.length];
    const method = methods[i % methods.length];
    const daysAgo = Math.floor(i / 6);
    const hour = 8 + (i % 12);
    const created = new Date(now - daysAgo * 86400000);
    created.setHours(hour, (i * 7) % 60, 0, 0);
    let status: "approved" | "pending_pix" | "pending_boleto" = "approved";
    if (method === "pix" && i % 9 === 0) status = "pending_pix";
    if (method === "boleto" && i % 8 === 0) status = "pending_boleto";
    const bump = product.id === products[0].id && i % 5 === 0 ? 3700 : 0;
    await createSale({
      productId: product.id,
      customer: randomBuyer(),
      method,
      origin: i % 4 === 0 ? "automatic" : "checkout",
      status,
      grossCents: product.priceCents + bump,
      bumpCents: bump,
      createdAt: created.toISOString(),
      silent: true,
    });
  }
}

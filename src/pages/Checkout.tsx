import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { money } from "../lib/format";
import type { Coupon, Product, Sale } from "../types";
import { Button, Input, Label, Select } from "../components/ui";
import { assetUrl } from "../lib/runtime";

type CheckoutData = {
  product: Product;
  bump: Product | null;
  upsell: Product | null;
  pixels: { meta: string; google: string; tiktok: string };
};

export default function Checkout() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<CheckoutData | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [document, setDocument] = useState("");
  const [method, setMethod] = useState<"pix" | "card" | "boleto">("pix");
  const [installments, setInstallments] = useState(1);
  const [includeBump, setIncludeBump] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [applied, setApplied] = useState<Coupon | null>(null);
  const [card, setCard] = useState({ number: "", holder: "", expiry: "", cvv: "" });
  const [pending, setPending] = useState<{ sale: Sale; qrDataUrl: string | null } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void api<CheckoutData>(`/api/checkout/${slug}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [slug]);

  const total = useMemo(() => {
    if (!data) return 0;
    let value = data.product.priceCents + (includeBump ? data.product.orderBumpPriceCents || 0 : 0);
    if (applied) {
      value = applied.discountType === "percent" ? Math.round(value * (1 - applied.discountValue / 100)) : Math.max(100, value - applied.discountValue);
    }
    return value;
  }, [data, includeBump, applied]);

  if (error && !data) {
    return <div className="grid min-h-screen place-items-center text-zinc-300">{error}</div>;
  }
  if (!data) return <div className="grid min-h-screen place-items-center text-zinc-400">Carregando checkout...</div>;

  const color = data.product.checkoutColor;

  const submit = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await api<{ sale: Sale; qrDataUrl: string | null }>(`/api/checkout/${slug}`, {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          phone,
          document,
          method,
          installments,
          includeBump,
          couponCode: applied?.code,
        }),
      });
      if (result.sale.status === "approved") navigate(`/obrigado/${result.sale.id}`);
      else setPending(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no pagamento");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="glass overflow-hidden rounded-[28px]">
          <div className="h-40" style={{ background: `linear-gradient(135deg, ${color}, #071018)` }} />
          <div className="p-6">
            <img src={assetUrl("logo.svg")} alt="Kvant" className="mb-4 h-10 w-10" />
            <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">{data.product.category}</p>
            <h1 className="mt-1 text-3xl font-semibold">{data.product.name}</h1>
            <p className="mt-3 text-sm leading-6 text-zinc-400">{data.product.description}</p>
            <div className="mt-5 flex items-end gap-3">
              <p className="text-3xl font-semibold" style={{ color }}>
                {money(data.product.priceCents)}
              </p>
              {data.product.comparePriceCents && (
                <p className="text-sm text-zinc-500 line-through">{money(data.product.comparePriceCents)}</p>
              )}
            </div>
          </div>
        </section>

        <section className="glass rounded-[28px] p-6">
          {pending ? (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">{pending.sale.method === "pix" ? "Pague com Pix" : "Boleto gerado"}</h2>
              {pending.qrDataUrl && <img src={pending.qrDataUrl} alt="QR Code Pix" className="mx-auto rounded-2xl bg-white p-3" />}
              {pending.sale.pixCode && (
                <div>
                  <Label>Pix copia e cola</Label>
                  <p className="mono break-all rounded-2xl bg-black/30 p-3 text-xs">{pending.sale.pixCode}</p>
                  <Button className="mt-2" variant="ghost" onClick={() => navigator.clipboard.writeText(pending.sale.pixCode || "")}>
                    Copiar código
                  </Button>
                </div>
              )}
              {pending.sale.boletoCode && (
                <div>
                  <Label>Linha digitável</Label>
                  <p className="mono rounded-2xl bg-black/30 p-3 text-xs">{pending.sale.boletoCode}</p>
                  <div className="mt-3 h-16 rounded-xl bg-[repeating-linear-gradient(90deg,#fff_0_2px,#111_2px_4px)]" />
                </div>
              )}
              {pending.sale.method === "pix" && (
                <Button
                  className="w-full"
                  onClick={async () => {
                    await api(`/api/sales/${pending.sale.id}/approve-pix`, { method: "POST" });
                    navigate(`/obrigado/${pending.sale.id}`);
                  }}
                >
                  Simular pagamento Pix aprovado
                </Button>
              )}
              {pending.sale.method === "boleto" && (
                <p className="text-sm text-zinc-400">Pedido registrado como pendente. O boleto será compensado após a confirmação.</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">Finalize sua compra</h2>
              <div>
                <Label>Nome completo</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <Label>E-mail</Label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Celular</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div>
                  <Label>CPF</Label>
                  <Input value={document} onChange={(e) => setDocument(e.target.value)} />
                </div>
              </div>

              {data.bump && data.product.orderBumpPriceCents && (
                <button
                  type="button"
                  onClick={() => setIncludeBump((v) => !v)}
                  className={`w-full rounded-2xl border p-3 text-left ${includeBump ? "border-emerald-400 bg-emerald-400/10" : "border-white/10"}`}
                >
                  <p className="text-sm font-semibold">Order bump: {data.bump.name}</p>
                  <p className="text-xs text-zinc-400">Adicionar por {money(data.product.orderBumpPriceCents)}</p>
                </button>
              )}

              <div className="flex gap-2">
                <Input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Cupom" />
                <Button
                  variant="ghost"
                  onClick={async () => {
                    try {
                      setApplied(await api<Coupon>(`/api/checkout/${slug}/coupon`, { method: "POST", body: JSON.stringify({ code: coupon }) }));
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Cupom inválido");
                    }
                  }}
                >
                  Aplicar
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(["pix", "card", "boleto"] as const).map((item) => (
                  <button
                    key={item}
                    onClick={() => setMethod(item)}
                    className={`rounded-2xl py-2 text-sm ${method === item ? "bg-white text-zinc-950" : "bg-white/5"}`}
                  >
                    {item === "pix" ? "Pix" : item === "card" ? "Cartão" : "Boleto"}
                  </button>
                ))}
              </div>

              {method === "card" && (
                <div className="space-y-2">
                  <div className="rounded-2xl bg-gradient-to-br from-zinc-800 to-zinc-950 p-4">
                    <p className="text-xs text-zinc-400">Kvant Pay</p>
                    <p className="mono mt-6 text-lg">{card.number || "•••• •••• •••• ••••"}</p>
                    <div className="mt-3 flex justify-between text-xs text-zinc-400">
                      <span>{card.holder || "NOME NO CARTÃO"}</span>
                      <span>{card.expiry || "MM/AA"}</span>
                    </div>
                  </div>
                  <Input placeholder="Número do cartão" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} />
                  <Input placeholder="Nome impresso" value={card.holder} onChange={(e) => setCard({ ...card, holder: e.target.value })} />
                  <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Validade" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} />
                    <Input placeholder="CVV" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value })} />
                  </div>
                  <Select value={installments} onChange={(e) => setInstallments(Number(e.target.value))}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}x de {money(Math.round(total / n))}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="text-sm text-zinc-400">Total</span>
                <span className="text-2xl font-semibold">{money(total)}</span>
              </div>
              {error && <p className="text-sm text-rose-300">{error}</p>}
              <Button className="w-full" disabled={loading} onClick={() => void submit()}>
                {loading ? "Processando..." : method === "card" ? "Pagar agora" : method === "pix" ? "Gerar Pix" : "Gerar boleto"}
              </Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

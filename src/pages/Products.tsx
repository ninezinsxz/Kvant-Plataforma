import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { money, parseMoneyInput } from "../lib/format";
import { useApp } from "../context/store";
import type { Product } from "../types";
import { Button, Card, Input, Label, Select, Textarea } from "../components/ui";

const empty = {
  name: "",
  description: "",
  price: "",
  compare: "",
  imageUrl: "",
  category: "Infoproduto",
  checkoutColor: "#34d399",
  orderBumpProductId: "",
  orderBumpPrice: "",
  couponCode: "",
  couponValue: "10",
};

export default function Products() {
  const { tick } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [copied, setCopied] = useState("");

  const load = () => api<Product[]>("/api/products").then(setProducts);
  useEffect(() => {
    void load();
  }, [tick]);

  const save = async () => {
    const payload = {
      name: form.name,
      description: form.description,
      priceCents: parseMoneyInput(form.price),
      comparePriceCents: form.compare ? parseMoneyInput(form.compare) : null,
      imageUrl: form.imageUrl,
      category: form.category,
      checkoutColor: form.checkoutColor,
      orderBumpProductId: form.orderBumpProductId || null,
      orderBumpPriceCents: form.orderBumpPrice ? parseMoneyInput(form.orderBumpPrice) : null,
      coupons: form.couponCode
        ? [{ code: form.couponCode, discountType: "percent", discountValue: Number(form.couponValue || 0) }]
        : [],
    };
    if (editing) await api(`/api/products/${editing}`, { method: "PUT", body: JSON.stringify(payload) });
    else await api("/api/products", { method: "POST", body: JSON.stringify(payload) });
    setForm(empty);
    setEditing(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">Produtos</h1>
      </div>

      <Card className="grid gap-3 md:grid-cols-2">
        <div>
          <Label>Nome</Label>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <Label>Categoria</Label>
          <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <Label>Descrição</Label>
          <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div>
          <Label>Preço</Label>
          <Input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="297,00" />
        </div>
        <div>
          <Label>Preço comparativo</Label>
          <Input value={form.compare} onChange={(e) => setForm({ ...form, compare: e.target.value })} placeholder="497,00" />
        </div>
        <div>
          <Label>Imagem / capa (URL)</Label>
          <Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
        </div>
        <div>
          <Label>Cor do checkout</Label>
          <Input type="color" value={form.checkoutColor} onChange={(e) => setForm({ ...form, checkoutColor: e.target.value })} />
        </div>
        <div>
          <Label>Order bump</Label>
          <Select value={form.orderBumpProductId} onChange={(e) => setForm({ ...form, orderBumpProductId: e.target.value })}>
            <option value="">Sem order bump</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Preço do order bump</Label>
          <Input value={form.orderBumpPrice} onChange={(e) => setForm({ ...form, orderBumpPrice: e.target.value })} />
        </div>
        <div>
          <Label>Cupom</Label>
          <Input value={form.couponCode} onChange={(e) => setForm({ ...form, couponCode: e.target.value })} placeholder="KVANT10" />
        </div>
        <div>
          <Label>Desconto do cupom (%)</Label>
          <Input value={form.couponValue} onChange={(e) => setForm({ ...form, couponValue: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <Button onClick={() => void save()}>{editing ? "Salvar alterações" : "Cadastrar produto"}</Button>
        </div>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        {products.map((product) => {
          const hash = window.location.hash.startsWith("#") || window.Capacitor?.isNativePlatform?.();
          const link = hash
            ? `${window.location.origin}${window.location.pathname}#/checkout/${product.slug}`
            : `${window.location.origin}/checkout/${product.slug}`;
          return (
            <Card key={product.id}>
              <div className="mb-3 h-24 rounded-2xl" style={{ background: `linear-gradient(135deg, ${product.checkoutColor}, #0b1220)` }} />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{product.name}</h2>
                  <p className="text-sm text-zinc-400">{product.category}</p>
                </div>
                <p className="font-semibold text-emerald-300">{money(product.priceCents)}</p>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-zinc-400">{product.description}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  onClick={async () => {
                    await navigator.clipboard.writeText(link);
                    setCopied(product.id);
                  }}
                >
                  {copied === product.id ? "Link copiado" : "Copiar checkout"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditing(product.id);
                    setForm({
                      name: product.name,
                      description: product.description,
                      price: (product.priceCents / 100).toFixed(2).replace(".", ","),
                      compare: product.comparePriceCents ? (product.comparePriceCents / 100).toFixed(2).replace(".", ",") : "",
                      imageUrl: product.imageUrl || "",
                      category: product.category,
                      checkoutColor: product.checkoutColor,
                      orderBumpProductId: product.orderBumpProductId || "",
                      orderBumpPrice: product.orderBumpPriceCents
                        ? (product.orderBumpPriceCents / 100).toFixed(2).replace(".", ",")
                        : "",
                      couponCode: product.coupons?.[0]?.code || "",
                      couponValue: String(product.coupons?.[0]?.discountValue || 10),
                    });
                  }}
                >
                  Editar
                </Button>
                <Button
                  variant="danger"
                  onClick={async () => {
                    if (!confirm("Excluir este produto?")) return;
                    await api(`/api/products/${product.id}`, { method: "DELETE" });
                    await load();
                  }}
                >
                  Excluir
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

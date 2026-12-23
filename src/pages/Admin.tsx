import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { money, parseMoneyInput } from "../lib/format";
import { requestNativePermission } from "../lib/notify";
import { useApp } from "../context/store";
import type { EngineConfig, FakeProduct } from "../types";
import { Button, Card, Input, Label, Select, Textarea } from "../components/ui";
import { IconShield } from "../components/Icons";

const emptyForm = {
  name: "",
  description: "",
  category: "Infoproduto",
  price: "",
  net: "",
};

export default function Admin() {
  const { tick, soundOn, setSoundOn } = useApp();
  const [products, setProducts] = useState<FakeProduct[]>([]);
  const [engine, setEngine] = useState<EngineConfig | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [productId, setProductId] = useState("");
  const [method, setMethod] = useState<"pix" | "card" | "boleto">("pix");
  const [burst, setBurst] = useState("5");
  const [message, setMessage] = useState("");

  const load = async () => {
    const [list, cfg] = await Promise.all([api<FakeProduct[]>("/api/fake-products"), api<EngineConfig>("/api/engine")]);
    setProducts(list);
    setEngine(cfg);
  };

  useEffect(() => {
    void load();
  }, [tick]);

  const saveProduct = async () => {
    const priceCents = parseMoneyInput(form.price);
    const payload = {
      name: form.name,
      description: form.description,
      category: form.category,
      priceCents,
      netCents: form.net ? parseMoneyInput(form.net) : undefined,
    };
    if (editing) await api(`/api/fake-products/${editing}`, { method: "PUT", body: JSON.stringify(payload) });
    else await api("/api/fake-products", { method: "POST", body: JSON.stringify(payload) });
    setForm(emptyForm);
    setEditing(null);
    await load();
  };

  const fire = async (count = 1) => {
    if (!products.length) {
      setMessage("Cadastre um produto com valor antes de gerar a notificação.");
      return;
    }
    if (count === 1) {
      await api("/api/engine/fire", {
        method: "POST",
        body: JSON.stringify({ productId: productId || undefined, method, forceApproved: true }),
      });
      setMessage("Venda gerada e sincronizada com a dashboard.");
    } else {
      await api("/api/engine/burst", {
        method: "POST",
        body: JSON.stringify({ count, productId: productId || undefined, method }),
      });
      setMessage(`Rajada de ${count} vendas enviada.`);
    }
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
          <IconShield />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">Painel interno</h1>
          <p className="text-sm text-zinc-400">Produtos de notificação, disparos e sincronização ao vivo.</p>
        </div>
      </div>

      <Card className="space-y-3">
        <h2 className="font-semibold">Produtos para notificações</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label>Nome do produto</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Categoria</Label>
            <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </div>
          <div>
            <Label>Valor (R$)</Label>
            <Input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="197,00" />
          </div>
          <div>
            <Label>Valor líquido / comissão</Label>
            <Input value={form.net} onChange={(e) => setForm({ ...form, net: e.target.value })} placeholder="Opcional" />
          </div>
          <div className="md:col-span-2">
            <Label>Descrição</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
        <Button onClick={() => void saveProduct()}>{editing ? "Salvar produto" : "Cadastrar produto"}</Button>
        <div className="space-y-2">
          {products.map((product) => (
            <div key={product.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-3">
              <div>
                <p className="font-medium">{product.name}</p>
                <p className="text-xs text-zinc-400">
                  {product.category} · {money(product.priceCents)} · líquido {money(product.netCents)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditing(product.id);
                    setForm({
                      name: product.name,
                      description: product.description,
                      category: product.category,
                      price: (product.priceCents / 100).toFixed(2).replace(".", ","),
                      net: (product.netCents / 100).toFixed(2).replace(".", ","),
                    });
                  }}
                >
                  Editar
                </Button>
                <Button
                  variant="danger"
                  onClick={async () => {
                    await api(`/api/fake-products/${product.id}`, { method: "DELETE" });
                    await load();
                  }}
                >
                  Remover
                </Button>
              </div>
            </div>
          ))}
          {products.length === 0 && <p className="text-sm text-zinc-500">Nenhum produto cadastrado ainda.</p>}
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Gerador de notificações</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Produto aleatório</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} · {money(product.priceCents)}
              </option>
            ))}
          </Select>
          <Select value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
            <option value="pix">Pix</option>
            <option value="card">Cartão</option>
            <option value="boleto">Boleto</option>
          </Select>
          <Input value={burst} onChange={(e) => setBurst(e.target.value)} placeholder="Quantidade da rajada" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void fire(1)}>Gerar 1 venda</Button>
          <Button variant="cyan" onClick={() => void fire(Math.max(2, Number(burst) || 5))}>
            Disparar rajada
          </Button>
        </div>
        {engine && (
          <div className="grid gap-3 md:grid-cols-2">
            <Select
              value={engine.intervalMs}
              onChange={async (e) => {
                const next = await api<EngineConfig>("/api/engine", {
                  method: "PUT",
                  body: JSON.stringify({ ...engine, intervalMs: Number(e.target.value) }),
                });
                setEngine(next);
              }}
            >
              <option value={5000}>A cada 5 segundos</option>
              <option value={15000}>A cada 15 segundos</option>
              <option value={30000}>A cada 30 segundos</option>
              <option value={60000}>A cada 60 segundos</option>
            </Select>
            <Button
              variant={engine.enabled ? "danger" : "ghost"}
              onClick={async () => {
                const next = await api<EngineConfig>("/api/engine", {
                  method: "PUT",
                  body: JSON.stringify({ ...engine, enabled: !engine.enabled }),
                });
                setEngine(next);
              }}
            >
              {engine.enabled ? "Pausar geração automática" : "Ligar geração automática"}
            </Button>
          </div>
        )}
        {message && <p className="text-sm text-emerald-300">{message}</p>}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Som e notificações nativas</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setSoundOn(!soundOn)}>
            {soundOn ? "Som das notificações ligado" : "Som das notificações mudo"}
          </Button>
          <Button variant="ghost" onClick={() => void requestNativePermission()}>
            Permitir notificações do aparelho
          </Button>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Zerar dashboard</h2>
        <p className="text-sm text-zinc-400">Remove vendas, saldos, gráfico e histórico para voltar tudo a R$ 0,00.</p>
        <Button
          variant="danger"
          onClick={async () => {
            if (!confirm("Zerar a dashboard e limpar todas as vendas?")) return;
            await api("/api/dashboard/reset", { method: "POST" });
            setMessage("Dashboard zerada.");
          }}
        >
          Zerar dashboard / limpar vendas
        </Button>
      </Card>
    </div>
  );
}

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { money } from "../lib/format";
import { useApp } from "../context/store";
import type { EngineConfig, Product } from "../types";
import { Button, Card, Input, Label, Select } from "../components/ui";

export default function AutoSales() {
  const { tick } = useApp();
  const [engine, setEngine] = useState<EngineConfig | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("");
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    const [cfg, list] = await Promise.all([api<EngineConfig>("/api/engine"), api<Product[]>("/api/products")]);
    setEngine(cfg);
    setProducts(list);
  };

  useEffect(() => {
    void load();
  }, [tick]);

  if (!engine) return <p className="text-zinc-400">Carregando motor...</p>;

  const save = async (patch: Partial<EngineConfig>) => {
    const next = await api<EngineConfig>("/api/engine", { method: "PUT", body: JSON.stringify({ ...engine, ...patch }) });
    setEngine(next);
  };

  const customGrossCents = custom ? Math.round(Number(custom.replace(",", ".")) * 100) : undefined;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Motor sincronizado</p>
        <h1 className="text-3xl font-semibold">Auto-Vendas & Notificações</h1>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{engine.enabled ? "Geração contínua ligada" : "Geração pausada"}</p>
          <p className="text-sm text-zinc-400">Cada venda grava no banco e atualiza o app em tempo real.</p>
        </div>
        <Button onClick={() => save({ enabled: !engine.enabled })}>{engine.enabled ? "Pausar motor" : "Ligar motor"}</Button>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-semibold">Intervalo</h2>
          <Select value={engine.intervalMode} onChange={(e) => save({ intervalMode: e.target.value as "fixed" | "random" })}>
            <option value="fixed">Fixo</option>
            <option value="random">Aleatório min-max</option>
          </Select>
          {engine.intervalMode === "fixed" ? (
            <Select value={engine.intervalMs} onChange={(e) => save({ intervalMs: Number(e.target.value) })}>
              <option value={5000}>5 segundos</option>
              <option value={15000}>15 segundos</option>
              <option value={30000}>30 segundos</option>
              <option value={60000}>60 segundos</option>
            </Select>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                value={engine.intervalMinMs / 1000}
                onChange={(e) => save({ intervalMinMs: Number(e.target.value) * 1000 })}
              />
              <Input
                type="number"
                value={engine.intervalMaxMs / 1000}
                onChange={(e) => save({ intervalMaxMs: Number(e.target.value) * 1000 })}
              />
            </div>
          )}
          <Label>Produtos</Label>
          <Select
            value={engine.productIds[0] || ""}
            onChange={(e) => save({ productIds: e.target.value ? [e.target.value] : [] })}
          >
            <option value="">Aleatório entre todos</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">Mix de pagamento</h2>
          <Label>Pix %</Label>
          <Input type="number" value={engine.pctPix} onChange={(e) => save({ pctPix: Number(e.target.value) })} />
          <Label>Cartão %</Label>
          <Input type="number" value={engine.pctCard} onChange={(e) => save({ pctCard: Number(e.target.value) })} />
          <Label>Boleto %</Label>
          <Input type="number" value={engine.pctBoleto} onChange={(e) => save({ pctBoleto: Number(e.target.value) })} />
          <Label>Taxa de aprovação %</Label>
          <Input type="number" value={engine.approvalRate} onChange={(e) => save({ approvalRate: Number(e.target.value) })} />
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="font-semibold">Disparo rápido e rajada</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Produto aleatório</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {money(p.priceCents)}
              </option>
            ))}
          </Select>
          <Input placeholder="Valor personalizado (opcional)" value={custom} onChange={(e) => setCustom(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={async () => {
              await api("/api/engine/fire", {
                method: "POST",
                body: JSON.stringify({ productId: productId || undefined, customGrossCents, forceApproved: true }),
              });
              setMessage("Venda gerada agora.");
            }}
          >
            Gerar 1 venda
          </Button>
          <Button
            variant="cyan"
            onClick={async () => {
              await api("/api/engine/burst", { method: "POST", body: JSON.stringify({ count: 5, productId: productId || undefined, customGrossCents }) });
              setMessage("Rajada de 5 vendas enviada.");
            }}
          >
            Rajada de 5
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              await api("/api/engine/burst", { method: "POST", body: JSON.stringify({ count: 10, productId: productId || undefined, customGrossCents }) });
              setMessage("Rajada de 10 vendas enviada.");
            }}
          >
            Rajada de 10
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (!confirm("Limpar apenas as vendas automáticas?")) return;
              const result = await api<{ removed: number }>("/api/sales/clear-automatic", { method: "POST" });
              setMessage(`${result.removed} vendas automáticas removidas.`);
            }}
          >
            Limpar vendas automáticas
          </Button>
        </div>
        {message && <p className="text-sm text-emerald-300">{message}</p>}
      </Card>
    </div>
  );
}

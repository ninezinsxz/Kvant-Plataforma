import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { dateTime, methodLabel, money, originLabel, statusLabel } from "../lib/format";
import { useApp } from "../context/store";
import type { Product, Sale } from "../types";
import { Badge, Button, Card, Input, Select, statusTone } from "../components/ui";

export default function Sales() {
  const { tick } = useApp();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [origin, setOrigin] = useState("");
  const [productId, setProductId] = useState("");
  const [selected, setSelected] = useState<Sale | null>(null);

  const load = async () => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (status) query.set("status", status);
    if (method) query.set("method", method);
    if (origin) query.set("origin", origin);
    if (productId) query.set("productId", productId);
    setSales(await api<Sale[]>(`/api/sales?${query}`));
  };

  useEffect(() => {
    void api<Product[]>("/api/products").then(setProducts);
  }, []);

  useEffect(() => {
    void load();
  }, [tick, q, status, method, origin, productId]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Operação</p>
        <h1 className="text-3xl font-semibold">Vendas</h1>
      </div>
      <Card className="grid gap-2 md:grid-cols-5">
        <Input placeholder="Buscar comprador ou produto" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos os status</option>
          <option value="approved">Aprovada</option>
          <option value="pending_pix">Pix pendente</option>
          <option value="pending_boleto">Boleto pendente</option>
          <option value="refunded">Reembolsada</option>
        </Select>
        <Select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">Todos os métodos</option>
          <option value="pix">Pix</option>
          <option value="card">Cartão</option>
          <option value="boleto">Boleto</option>
        </Select>
        <Select value={origin} onChange={(e) => setOrigin(e.target.value)}>
          <option value="">Todas as origens</option>
          <option value="checkout">Checkout real</option>
          <option value="automatic">Automáticas</option>
        </Select>
        <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">Todos os produtos</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Card>

      <div className="overflow-hidden rounded-3xl border border-white/5">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-4 py-3">Comprador</th>
              <th className="px-4 py-3">Produto</th>
              <th className="px-4 py-3">Método</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Líquido</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((sale) => (
              <tr
                key={sale.id}
                className="cursor-pointer border-t border-white/5 hover:bg-white/5"
                onClick={() => void api<Sale>(`/api/sales/${sale.id}`).then(setSelected)}
              >
                <td className="px-4 py-3">
                  <p>{sale.customerName}</p>
                  <p className="text-xs text-zinc-500">{dateTime(sale.createdAt)}</p>
                </td>
                <td className="px-4 py-3">{sale.productName}</td>
                <td className="px-4 py-3">{methodLabel(sale.method)}</td>
                <td className="px-4 py-3">
                  <Badge tone={statusTone(sale.status)}>{statusLabel(sale.status)}</Badge>
                </td>
                <td className="px-4 py-3">{money(sale.netCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setSelected(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-[#0d131b] p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Detalhe da venda</p>
            <h2 className="mt-1 text-2xl font-semibold">{selected.customerName}</h2>
            <p className="text-sm text-zinc-400">{selected.customerEmail}</p>
            <div className="mt-5 space-y-2 text-sm">
              <p>Produto: {selected.productName}</p>
              <p>Origem: {originLabel(selected.origin)}</p>
              <p>Método: {methodLabel(selected.method)}</p>
              <p>Bruto: {money(selected.grossCents)}</p>
              <p>Taxa: {money(selected.feeCents)}</p>
              <p>Líquido: {money(selected.netCents)}</p>
              <p>Status: {statusLabel(selected.status)}</p>
            </div>
            <div className="mt-5 space-y-2 rounded-2xl bg-white/5 p-4 text-sm">
              <p className="font-semibold">Linha do tempo</p>
              <p>Pedido criado · {dateTime(selected.createdAt)}</p>
              {selected.approvedAt && <p>Pagamento aprovado · {dateTime(selected.approvedAt)}</p>}
              {selected.refundedAt && <p>Reembolso · {dateTime(selected.refundedAt)}</p>}
            </div>
            <div className="mt-5 flex gap-2">
              {selected.status === "pending_pix" && (
                <Button
                  onClick={async () => {
                    setSelected(await api<Sale>(`/api/sales/${selected.id}/approve-pix`, { method: "POST" }));
                  }}
                >
                  Aprovar Pix
                </Button>
              )}
              {selected.status === "approved" && (
                <Button
                  variant="danger"
                  onClick={async () => {
                    setSelected(await api<Sale>(`/api/sales/${selected.id}/refund`, { method: "POST" }));
                  }}
                >
                  Reembolsar
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

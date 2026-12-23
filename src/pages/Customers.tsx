import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { dateTime, money } from "../lib/format";
import { useApp } from "../context/store";
import { Card, Input } from "../components/ui";

type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  salesCount: number;
  approvedCount: number;
  spentCents: number;
  lastSaleAt: string;
};

export default function Customers() {
  const { tick } = useApp();
  const [rows, setRows] = useState<Customer[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    void api<Customer[]>("/api/customers").then(setRows);
  }, [tick]);

  const filtered = rows.filter(
    (c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.email.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Base</p>
        <h1 className="text-3xl font-semibold">Clientes</h1>
      </div>
      <Input placeholder="Buscar cliente" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((customer) => (
          <Card key={customer.id}>
            <h2 className="font-semibold">{customer.name}</h2>
            <p className="text-sm text-zinc-400">{customer.email}</p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <p>Vendas: {customer.salesCount}</p>
              <p>Aprovadas: {customer.approvedCount}</p>
              <p>Total: {money(customer.spentCents)}</p>
              <p>Última: {dateTime(customer.lastSaleAt)}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

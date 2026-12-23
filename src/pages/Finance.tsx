import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { dateTime, money, parseMoneyInput } from "../lib/format";
import { useApp } from "../context/store";
import { Button, Card, Input, Label } from "../components/ui";

type FinanceData = {
  availableCents: number;
  pendingCents: number;
  withdrawnCents: number;
  withdrawals: { id: string; pixKey: string; amountCents: number; status: string; createdAt: string }[];
};

export default function Finance() {
  const { tick } = useApp();
  const [data, setData] = useState<FinanceData | null>(null);
  const [pixKey, setPixKey] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const load = () => api<FinanceData>("/api/finance").then(setData);
  useEffect(() => {
    void load();
  }, [tick]);

  if (!data) return <p className="text-zinc-400">Carregando financeiro...</p>;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Caixa</p>
        <h1 className="text-3xl font-semibold">Financeiro & Saques</h1>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Card>
          <p className="text-sm text-zinc-400">Saldo disponível</p>
          <p className="mt-2 text-3xl font-semibold text-emerald-300">{money(data.availableCents)}</p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-400">Saldo a liberar</p>
          <p className="mt-2 text-3xl font-semibold">{money(data.pendingCents)}</p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-400">Total sacado</p>
          <p className="mt-2 text-3xl font-semibold">{money(data.withdrawnCents)}</p>
        </Card>
      </div>
      <Card className="max-w-xl space-y-3">
        <h2 className="font-semibold">Solicitar saque via Pix</h2>
        <div>
          <Label>Chave Pix</Label>
          <Input value={pixKey} onChange={(e) => setPixKey(e.target.value)} placeholder="e-mail, CPF ou aleatória" />
        </div>
        <div>
          <Label>Valor</Label>
          <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="150,00" />
        </div>
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <Button
          onClick={async () => {
            try {
              setError("");
              await api("/api/withdrawals", {
                method: "POST",
                body: JSON.stringify({ pixKey, amountCents: parseMoneyInput(amount) }),
              });
              setAmount("");
              await load();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Falha no saque");
            }
          }}
        >
          Solicitar saque
        </Button>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Extrato de saques</h2>
        <div className="space-y-2">
          {data.withdrawals.map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-3 text-sm">
              <div>
                <p>{item.pixKey}</p>
                <p className="text-xs text-zinc-500">{dateTime(item.createdAt)}</p>
              </div>
              <p className="font-semibold">{money(item.amountCents)}</p>
            </div>
          ))}
          {data.withdrawals.length === 0 && <p className="text-sm text-zinc-500">Nenhum saque ainda.</p>}
        </div>
      </Card>
    </div>
  );
}

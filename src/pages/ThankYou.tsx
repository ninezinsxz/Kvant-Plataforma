import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { money } from "../lib/format";
import type { Sale } from "../types";
import { Button } from "../components/ui";
import { assetUrl } from "../lib/runtime";

export default function ThankYou() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sale, setSale] = useState<Sale | null>(null);

  useEffect(() => {
    void api<Sale>(`/api/sales/${id}`).then(setSale);
  }, [id]);

  if (!sale) return <div className="grid min-h-screen place-items-center">Confirmando pagamento...</div>;

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="glass w-full max-w-lg rounded-[28px] p-8 text-center">
        <img src={assetUrl("logo.svg")} alt="Kvant" className="mx-auto h-14 w-14" />
        <p className="mt-4 text-xs uppercase tracking-[0.2em] text-emerald-300">Pagamento confirmado</p>
        <h1 className="mt-2 text-3xl font-semibold">Obrigado, {sale.customerName.split(" ")[0]}!</h1>
        <p className="mt-3 text-sm text-zinc-400">
          Sua compra de <strong>{sale.productName}</strong> foi aprovada. Enviamos os detalhes para {sale.customerEmail}.
        </p>
        <p className="mt-4 text-2xl font-semibold">{money(sale.grossCents)}</p>
        {sale.upsell && (
          <div className="mt-6 rounded-2xl border border-cyan-300/20 bg-cyan-300/5 p-4 text-left">
            <p className="text-xs uppercase tracking-[0.16em] text-cyan-300">Oferta única</p>
            <h2 className="mt-1 font-semibold">{sale.upsell.name}</h2>
            <p className="mt-1 text-sm text-zinc-400">{sale.upsell.description}</p>
            <Button className="mt-3 w-full" variant="cyan" onClick={() => navigate(`/checkout/${sale.upsell?.slug}`)}>
              Adicionar por {money(sale.upsell.priceCents)}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

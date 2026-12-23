import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getApiBase, setApiBase } from "../lib/api";
import { useApp } from "../context/store";
import { Button, Card, Input, Label } from "../components/ui";
import { IconShield } from "../components/Icons";

export default function Settings() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  const [url, setUrl] = useState(getApiBase());
  const [saved, setSaved] = useState("");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">Ajustes</h1>
        <p className="text-sm text-zinc-400">{user ? `${user.name} · ${user.email}` : "Conta"}</p>
      </div>

      <button
        onClick={() => navigate("/painel")}
        className="glass flex w-full items-center gap-3 rounded-3xl p-4 text-left"
      >
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
          <IconShield />
        </span>
        <span>
          <span className="block font-semibold">Painel interno</span>
          <span className="text-sm text-zinc-400">Produtos de notificação, disparos e sincronização</span>
        </span>
      </button>

      <Card className="space-y-3">
        <h2 className="font-semibold">Servidor remoto (opcional)</h2>
        <p className="text-sm text-zinc-400">
          No celular o app funciona sozinho, com os dados salvos no aparelho. Informe uma URL só se quiser sincronizar com
          um servidor Kvant.
        </p>
        <div>
          <Label>Endereço</Label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://seu-servidor.kvant.app" />
        </div>
        <Button
          onClick={() => {
            setApiBase(url);
            setSaved("Preferência salva. Recarregando...");
            window.setTimeout(() => window.location.reload(), 400);
          }}
        >
          Salvar e reconectar
        </Button>
        {saved && <p className="text-sm text-emerald-300">{saved}</p>}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Conta</h2>
        <Button
          variant="ghost"
          onClick={async () => {
            await logout();
          }}
        >
          Sair da conta
        </Button>
      </Card>
    </div>
  );
}

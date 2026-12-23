import { useState } from "react";
import { getApiBase, setApiBase } from "../lib/api";
import { Button, Card, Input, Label } from "../components/ui";

export default function Settings() {
  const [url, setUrl] = useState(getApiBase());
  const [saved, setSaved] = useState("");

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Aplicativo</p>
        <h1 className="text-3xl font-semibold">Configurações</h1>
      </div>
      <Card className="max-w-xl space-y-3">
        <h2 className="font-semibold">URL da API / Servidor</h2>
        <p className="text-sm text-zinc-400">
          Deixe em branco para usar o servidor local. Nos apps Android, iOS e Windows você pode apontar para um servidor
          Kvant remoto e manter a sincronização em tempo real.
        </p>
        <div>
          <Label>Endereço</Label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://seu-servidor.kvant.app" />
        </div>
        <Button
          onClick={() => {
            setApiBase(url);
            setSaved("URL salva. Recarregando...");
            window.setTimeout(() => window.location.reload(), 400);
          }}
        >
          Salvar e reconectar
        </Button>
        {saved && <p className="text-sm text-emerald-300">{saved}</p>}
      </Card>
    </div>
  );
}

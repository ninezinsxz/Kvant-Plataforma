import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { dateTime } from "../lib/format";
import { Button, Card, Input, Label } from "../components/ui";

type Hook = { id: string; name: string; url: string; events: string; active: number };
type Log = { id: string; webhookId: string; event: string; status: number; response: string | null; createdAt: string };

export default function Integrations() {
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [pixels, setPixels] = useState({ meta: "", google: "", tiktok: "" });
  const [name, setName] = useState("Produção");
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState(["sale.approved", "pix.generated", "sale.refunded"]);

  const load = async () => {
    const data = await api<{ items: Hook[]; logs: Log[]; pixels: typeof pixels }>("/api/webhooks");
    setHooks(data.items);
    setLogs(data.logs);
    setPixels(data.pixels);
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Conexões</p>
        <h1 className="text-3xl font-semibold">Integrações & Webhooks</h1>
      </div>
      <Card className="space-y-3">
        <h2 className="font-semibold">Novo webhook</h2>
        <div>
          <Label>Nome</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label>URL</Label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://seu-sistema.com/webhook" />
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {["sale.approved", "pix.generated", "sale.refunded"].map((event) => (
            <label key={event} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={events.includes(event)}
                onChange={(e) =>
                  setEvents((prev) => (e.target.checked ? [...prev, event] : prev.filter((item) => item !== event)))
                }
              />
              {event}
            </label>
          ))}
        </div>
        <Button
          onClick={async () => {
            await api("/api/webhooks", { method: "POST", body: JSON.stringify({ name, url, events }) });
            setUrl("");
            await load();
          }}
        >
          Cadastrar webhook
        </Button>
      </Card>

      <div className="grid gap-3">
        {hooks.map((hook) => (
          <Card key={hook.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{hook.name}</p>
              <p className="text-sm text-zinc-400">{hook.url}</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={async () => {
                  await api(`/api/webhooks/${hook.id}/test`, { method: "POST" });
                  await load();
                }}
              >
                Testar envio
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await api(`/api/webhooks/${hook.id}`, { method: "DELETE" });
                  await load();
                }}
              >
                Remover
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Card className="space-y-3">
        <h2 className="font-semibold">Pixels</h2>
        <div>
          <Label>Meta Pixel</Label>
          <Input value={pixels.meta} onChange={(e) => setPixels({ ...pixels, meta: e.target.value })} />
        </div>
        <div>
          <Label>Google Ads / Analytics</Label>
          <Input value={pixels.google} onChange={(e) => setPixels({ ...pixels, google: e.target.value })} />
        </div>
        <div>
          <Label>TikTok Pixel</Label>
          <Input value={pixels.tiktok} onChange={(e) => setPixels({ ...pixels, tiktok: e.target.value })} />
        </div>
        <Button
          onClick={async () => {
            await api("/api/pixels", { method: "PUT", body: JSON.stringify(pixels) });
          }}
        >
          Salvar pixels
        </Button>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Log de entregas</h2>
        <div className="space-y-2 text-sm">
          {logs.map((log) => (
            <div key={log.id} className="rounded-2xl bg-white/5 px-3 py-2">
              <p>
                {log.event} · HTTP {log.status || "falha"} · {dateTime(log.createdAt)}
              </p>
              <p className="truncate text-xs text-zinc-500">{log.response}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

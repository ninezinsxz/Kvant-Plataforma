import { dateTime } from "../lib/format";
import { useApp } from "../context/store";
import { Button, Card } from "../components/ui";
import { assetUrl } from "../lib/runtime";

export default function Notifications() {
  const { notifications, markRead } = useApp();
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Central</p>
          <h1 className="text-3xl font-semibold">Notificações</h1>
        </div>
        <Button variant="ghost" onClick={() => void markRead()}>
          Marcar como lidas
        </Button>
      </div>
      <div className="space-y-2">
        {notifications.map((item) => (
          <Card key={item.id} className={item.read ? "opacity-70" : ""}>
            <div className="flex items-start gap-3">
              <img src={assetUrl("logo.svg")} alt="" className="h-10 w-10" />
              <div>
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-zinc-400">{item.body}</p>
                <p className="mt-1 text-xs text-zinc-500">{dateTime(item.createdAt)}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

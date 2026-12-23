import { eq } from "drizzle-orm";
import { v4 as uuid } from "uuid";
import { db, schema } from "./db.ts";
import { nowIso } from "./money.ts";

export async function dispatchWebhooks(event: string, payload: unknown): Promise<void> {
  const hooks = db.select().from(schema.webhooks).all().filter((hook) => hook.active === 1);
  await Promise.all(
    hooks.map(async (hook) => {
      let events: string[] = [];
      try {
        events = JSON.parse(hook.events);
      } catch {
        events = [];
      }
      if (!events.includes(event) && !events.includes("*")) return;
      await deliver(hook.id, hook.url, event, payload);
    }),
  );
}

export async function deliver(
  webhookId: string,
  url: string,
  event: string,
  payload: unknown,
): Promise<{ status: number; response: string }> {
  let status = 0;
  let response = "";
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("URL inválida");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Kvant-Event": event,
      },
      body: JSON.stringify({ event, data: payload, sentAt: nowIso() }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    status = res.status;
    response = (await res.text()).slice(0, 500);
  } catch (error) {
    status = 0;
    response = error instanceof Error ? error.message : "Falha no envio";
  }

  db.insert(schema.webhookLogs)
    .values({
      id: uuid(),
      webhookId,
      event,
      status,
      response,
      createdAt: nowIso(),
    })
    .run();

  return { status, response };
}

export function listWebhookLogs(limit = 80) {
  return db
    .select()
    .from(schema.webhookLogs)
    .all()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export function getWebhook(id: string) {
  return db.select().from(schema.webhooks).where(eq(schema.webhooks.id, id)).get();
}

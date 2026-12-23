import { db, schema } from "./db.ts";
import { defaultEngine, getSetting, saveEngine, savePixels, setSetting } from "./settings.ts";

export async function seedIfNeeded() {
  if (!getSetting("engine")) saveEngine({ ...defaultEngine, enabled: false });
  if (!getSetting("pixels")) savePixels({ meta: "", google: "", tiktok: "" });

  if (getSetting("zero_dashboard_v2") !== "1") {
    db.delete(schema.sales).run();
    db.delete(schema.notifications).run();
    db.delete(schema.customers).run();
    db.delete(schema.withdrawals).run();
    setSetting("zero_dashboard_v2", "1");
  }

  setSetting("seeded", "1");
}

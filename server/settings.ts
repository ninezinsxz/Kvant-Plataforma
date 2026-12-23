import { eq } from "drizzle-orm";
import { db, schema } from "./db.ts";

export type EngineConfig = {
  enabled: boolean;
  intervalMode: "fixed" | "random";
  intervalMs: number;
  intervalMinMs: number;
  intervalMaxMs: number;
  productIds: string[];
  pctPix: number;
  pctCard: number;
  pctBoleto: number;
  approvalRate: number;
};

export type PixelConfig = {
  meta: string;
  google: string;
  tiktok: string;
};

export const defaultEngine: EngineConfig = {
  enabled: false,
  intervalMode: "fixed",
  intervalMs: 15000,
  intervalMinMs: 5000,
  intervalMaxMs: 30000,
  productIds: [],
  pctPix: 70,
  pctCard: 25,
  pctBoleto: 5,
  approvalRate: 82,
};

export function getSetting(key: string, fallback = ""): string {
  const row = db.select().from(schema.settings).where(eq(schema.settings.key, key)).get();
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string): void {
  db.insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } })
    .run();
}

export function getEngine(): EngineConfig {
  const raw = getSetting("engine");
  if (!raw) return { ...defaultEngine };
  try {
    return { ...defaultEngine, ...JSON.parse(raw) };
  } catch {
    return { ...defaultEngine };
  }
}

export function saveEngine(config: EngineConfig): EngineConfig {
  const next = { ...defaultEngine, ...config };
  setSetting("engine", JSON.stringify(next));
  return next;
}

export function getPixels(): PixelConfig {
  const raw = getSetting("pixels");
  if (!raw) return { meta: "", google: "", tiktok: "" };
  try {
    return { meta: "", google: "", tiktok: "", ...JSON.parse(raw) };
  } catch {
    return { meta: "", google: "", tiktok: "" };
  }
}

export function savePixels(pixels: PixelConfig): PixelConfig {
  setSetting("pixels", JSON.stringify(pixels));
  return pixels;
}

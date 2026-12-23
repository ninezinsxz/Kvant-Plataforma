export function feeFromGross(grossCents: number): number {
  return Math.round(grossCents * 0.0499) + 100;
}

export function netFromGross(grossCents: number, customNetCents?: number | null): { feeCents: number; netCents: number } {
  if (customNetCents != null && Number.isFinite(customNetCents)) {
    const netCents = Math.max(0, Math.min(grossCents, Math.round(customNetCents)));
    return { feeCents: Math.max(0, grossCents - netCents), netCents };
  }
  const feeCents = Math.min(grossCents, feeFromGross(grossCents));
  return { feeCents, netCents: Math.max(0, grossCents - feeCents) };
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function uid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function pixPayload(amountCents: number, txid: string): string {
  const amount = (amountCents / 100).toFixed(2);
  const merchant = "KVANT PAGAMENTOS";
  const city = "SAO PAULO";
  const gui = "BR.GOV.BCB.PIX";
  const key = txid.replace(/-/g, "").slice(0, 32);
  const mai = `0014${gui}01${String(key.length).padStart(2, "0")}${key}`;
  const additional = `05${String(txid.slice(0, 25).length).padStart(2, "0")}${txid.slice(0, 25)}`;
  const payload =
    `00020126${String(mai.length).padStart(2, "0")}${mai}` +
    `52040000530398654${String(amount.length).padStart(2, "0")}${amount}` +
    `5802BR59${String(merchant.length).padStart(2, "0")}${merchant}` +
    `60${String(city.length).padStart(2, "0")}${city}` +
    `62${String(additional.length).padStart(2, "0")}${additional}6304`;
  return payload + crc16(payload);
}

function crc16(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function boletoCode(): string {
  const digits = Array.from({ length: 47 }, () => Math.floor(Math.random() * 10)).join("");
  return `${digits.slice(0, 5)}.${digits.slice(5, 10)} ${digits.slice(10, 15)}.${digits.slice(15, 21)} ${digits.slice(21, 26)} ${digits.slice(26, 32)} ${digits.slice(32, 33)} ${digits.slice(33)}`;
}

export async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(password);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

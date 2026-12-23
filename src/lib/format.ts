export function money(cents: number | null | undefined): string {
  return ((cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function dateTime(value: string): string {
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    approved: "Aprovada",
    pending_pix: "Pix pendente",
    pending_boleto: "Boleto pendente",
    refunded: "Reembolsada",
  };
  return map[status] ?? status;
}

export function methodLabel(method: string): string {
  const map: Record<string, string> = { pix: "Pix", card: "Cartão", boleto: "Boleto" };
  return map[method] ?? method;
}

export function originLabel(origin: string): string {
  return origin === "automatic" ? "Automática" : "Checkout real";
}

export function parseMoneyInput(value: string): number {
  const normalized = value.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  return Math.round(Number(normalized || 0) * 100);
}

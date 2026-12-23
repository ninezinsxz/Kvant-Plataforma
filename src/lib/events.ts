type Handler = (event: string, data: unknown) => void;

const listeners = new Set<Handler>();

export function emitLocal(event: string, data: unknown = {}): void {
  for (const listener of listeners) listener(event, data);
}

export function onLocalEvent(handler: Handler): () => void {
  listeners.add(handler);
  return () => listeners.delete(handler);
}
